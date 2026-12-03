import type { Deps } from "../../deps.js";
import { GeminiError, type GeminiPart } from "../../clients/gemini.js";
import type { UploadRow } from "../../db/rows.js";
import { AppError } from "../../lib/errors.js";
import { resolveUploads } from "../uploads.js";
import { useMarketingAllowance } from "./limits.js";
import { getAdaptPrompt, getAdaptShorteningPrompt } from "./prompts/adapt.js";
import {
  getAdvertisementPrompt,
  getAdvertisementShorteningPrompt,
} from "./prompts/advertisement.js";

/** Template media paths as the app shows them; the frontend serves them under /media. */
export const TEMPLATE_MEDIA_PREFIX = "/media/assets/";
// Where those files really live. Only the server knows this; it never reaches the browser.
const TEMPLATE_ORIGIN =
  "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_console_assets/";

/** True for a path under the template folder, with no tricks (dot segments, encodings, queries, hosts). */
export function isTemplateMediaUrl(value: string): boolean {
  if (!value.startsWith(TEMPLATE_MEDIA_PREFIX)) return false;
  const rest = value.slice(TEMPLATE_MEDIA_PREFIX.length);
  if (rest === "" || rest.includes("..") || rest.startsWith("/")) return false;
  return /^[A-Za-z0-9_\-./]+$/.test(rest);
}

/** The real link a checked template path is fetched from. */
export function templateOriginUrl(value: string): string {
  return `${TEMPLATE_ORIGIN}${value.slice(TEMPLATE_MEDIA_PREFIX.length)}`;
}

/** Frames a second Gemini samples from a template's preview video. */
export const TEMPLATE_VIDEO_FPS = 2;
export const MAX_TEMPLATE_VIDEO_BYTES = 15 * 1024 * 1024;
/** Raw bytes of all inline media (photos and video) sent to Gemini in one call. */
export const MAX_INLINE_MEDIA_BYTES = 15 * 1024 * 1024;

export type AdvertisementInput = {
  mode: "advertisement";
  brief: string;
  duration: string;
  charactersLimit: number;
  productUploadId: string;
  avatarUploadId?: string;
  referenceUploadIds: string[];
  templateVideoUrl?: string;
};

export type AdaptInput = {
  mode: "adapt";
  prompt: string;
  charactersLimit: number;
  productUploadId?: string;
  productName?: string;
  productDescription?: string;
  avatarUploadId?: string;
  avatarName?: string;
  avatarDescription?: string;
};

type Media = { label: string; upload: UploadRow };

const failed = () =>
  new AppError(
    502,
    "PROMPT_FAILED",
    "Couldn't write the ad prompt. Try again.",
  );

function requireGemini(deps: Deps) {
  if (!deps.gemini) {
    throw new AppError(
      503,
      "MARKETING_UNAVAILABLE",
      "Ad prompts aren't available right now.",
    );
  }
  return deps.gemini;
}

/** The ready uploads for these ids, in order (ownership checked). */
async function loadMedia(
  deps: Deps,
  userId: string,
  items: Array<{ label: string; uploadId: string }>,
): Promise<Media[]> {
  const rows = await resolveUploads(
    deps,
    userId,
    items.map((i) => i.uploadId),
  );
  // Only photos go to Gemini as images (resolveUploads also accepts clips).
  for (const row of rows) {
    if (!deps.config.UPLOAD_MIME_TYPES.includes(row.mime_type)) {
      throw new AppError(
        422,
        "VALIDATION_FAILED",
        "Use a JPEG, PNG or WebP photo.",
      );
    }
  }
  const total = rows.reduce((sum, row) => sum + Number(row.size_bytes), 0);
  if (total > MAX_INLINE_MEDIA_BYTES) {
    throw new AppError(
      422,
      "VALIDATION_FAILED",
      "Your photos are too large together. Use smaller photos or fewer reference photos.",
    );
  }
  return rows.map((upload, i) => ({ label: items[i].label, upload }));
}

async function mediaParts(deps: Deps, media: Media[]): Promise<GeminiPart[]> {
  const parts: GeminiPart[] = [];
  for (const { label, upload } of media) {
    const bytes = await deps.storage.readObjectStart(
      upload.bucket,
      upload.path,
      deps.config.UPLOAD_MAX_BYTES,
    );
    if (!bytes) {
      throw new AppError(422, "UPLOAD_NOT_READY", "Upload is not ready", {
        uploadId: upload.id,
        reason: "not_uploaded",
      });
    }
    parts.push(
      { text: `${label}: use this media as visual reference.` },
      {
        inlineData: {
          mimeType: upload.mime_type,
          data: bytes.toString("base64"),
        },
      },
    );
  }
  return parts;
}

/** The template video as a part; null (with a warning) when it can't be fetched. */
async function templateVideoParts(
  deps: Deps,
  url: string,
  photoBytes: number,
): Promise<GeminiPart[]> {
  try {
    const res = await deps.web.get(templateOriginUrl(url), {
      maxBytes: MAX_TEMPLATE_VIDEO_BYTES,
      accept: "video/*",
    });
    if (photoBytes + res.body.length > MAX_INLINE_MEDIA_BYTES) {
      deps.logger.warn("marketing template video skipped", {
        reason: "too_large_with_photos",
      });
      return [];
    }
    const mimeType = res.contentType.split(";")[0].trim() || "video/mp4";
    return [
      { text: "Reference video 1: use this media as visual reference." },
      {
        inlineData: { mimeType, data: res.body.toString("base64") },
        // Short ads cut quickly; Gemini's default 1 frame a second misses shots.
        videoMetadata: { fps: TEMPLATE_VIDEO_FPS },
      },
    ];
  } catch (err) {
    deps.logger.warn("marketing template video skipped", {
      reason: err instanceof Error ? err.name : "unknown",
    });
    return [];
  }
}

/** A reply as plain text: `{ enhanced_prompt }` or `{ text }` when it is JSON like that. */
function replyText(reply: string): string {
  try {
    const json: unknown = JSON.parse(reply);
    if (json && typeof json === "object") {
      const { enhanced_prompt, text } = json as Record<string, unknown>;
      if (typeof enhanced_prompt === "string") return enhanced_prompt.trim();
      if (typeof text === "string") return text.trim();
    }
  } catch {
    // Not JSON: the reply is the prompt.
  }
  return reply.trim();
}

/** Asks Gemini; one text-only shortening call when the answer is over the limit. */
async function ask(
  deps: Deps,
  parts: GeminiPart[],
  limit: number,
  shorten: (generated: string) => string,
): Promise<string> {
  const gemini = requireGemini(deps);
  try {
    const first = replyText(await gemini.generateText(parts));
    if (first !== "" && first.length <= limit) return first;
    if (first === "") throw failed();
    const second = replyText(
      await gemini.generateText([{ text: shorten(first) }]),
    );
    if (second === "" || second.length > limit) throw failed();
    return second;
  } catch (err) {
    if (err instanceof GeminiError) {
      deps.logger.warn("marketing prompt gemini error", {
        status: err.status,
      });
      throw failed();
    }
    throw err;
  }
}

export async function writeAdvertisementPrompt(
  deps: Deps,
  userId: string,
  input: AdvertisementInput,
): Promise<string> {
  // 1. Gemini on, then the uploads are the user's, then the allowance.
  requireGemini(deps);
  const hasAvatar = input.avatarUploadId !== undefined;
  const items = [{ label: "@Image1", uploadId: input.productUploadId }];
  if (input.avatarUploadId) {
    items.push({ label: "@Image2", uploadId: input.avatarUploadId });
  }
  input.referenceUploadIds.forEach((uploadId, i) => {
    items.push({ label: `@Image${i + (hasAvatar ? 3 : 2)}`, uploadId });
  });
  const media = await loadMedia(deps, userId, items);
  await useMarketingAllowance(deps, userId, "prompt");

  // 2. Instructions, the photos, then the template video.
  const parts: GeminiPart[] = [
    {
      text: getAdvertisementPrompt({
        prompt: input.brief,
        duration: input.duration,
        hasAvatarImage: hasAvatar,
        charactersLimit: input.charactersLimit,
      }),
    },
    ...(await mediaParts(deps, media)),
  ];
  if (input.templateVideoUrl) {
    const photoBytes = media.reduce(
      (sum, m) => sum + Number(m.upload.size_bytes),
      0,
    );
    parts.push(
      ...(await templateVideoParts(deps, input.templateVideoUrl, photoBytes)),
    );
  }

  // 3. Ask, shortening once when it is too long.
  return ask(deps, parts, input.charactersLimit, (generated) =>
    getAdvertisementShorteningPrompt({
      prompt: generated,
      originalPrompt: input.brief,
      charactersLimit: input.charactersLimit,
    }),
  );
}

export async function adaptTemplatePrompt(
  deps: Deps,
  userId: string,
  input: AdaptInput,
): Promise<string> {
  requireGemini(deps);
  const items: Array<{ label: string; uploadId: string }> = [];
  if (input.productUploadId) {
    items.push({ label: "@Image1", uploadId: input.productUploadId });
  }
  if (input.avatarUploadId) {
    items.push({ label: "@Image2", uploadId: input.avatarUploadId });
  }
  const media = await loadMedia(deps, userId, items);
  await useMarketingAllowance(deps, userId, "prompt");

  const parts: GeminiPart[] = [
    {
      text: getAdaptPrompt({
        prompt: input.prompt,
        productName: input.productName,
        productDescription: input.productDescription,
        avatarName: input.avatarName,
        avatarDescription: input.avatarDescription,
        hasProductImage: input.productUploadId !== undefined,
        hasAvatarImage: input.avatarUploadId !== undefined,
        charactersLimit: input.charactersLimit,
      }),
    },
    ...(await mediaParts(deps, media)),
  ];
  return ask(deps, parts, input.charactersLimit, (generated) =>
    getAdaptShorteningPrompt({
      prompt: generated,
      originalPrompt: input.prompt,
      charactersLimit: input.charactersLimit,
    }),
  );
}
