import { ApiError } from "@/lib/api/client";
import type { PublicModel } from "@/lib/api/types";
import { isSessionEnded, messageForError, OUT_OF_CREDITS_MESSAGE } from "@/lib/generate/messages";
import type { AdAsset, MarketingAdData } from "@/types/marketing";
import { promptLimit, type AdaptPromptBody, type WritePromptBody } from "./api";
import { buildBrief } from "./brief";
import type { ComposerState } from "./composer";
import { galleryVideoUrl } from "./gallery";

// The longest adapted recipe the backend writes.
const ADAPT_LIMIT = 2000;
// A project title's limit.
const TITLE_LIMIT = 120;
const RATE_LIMITED = "Too many requests. Try again in a few minutes.";
const UNAVAILABLE = "Ad prompts aren't available right now.";
export const PROMPT_FAILED = "Couldn't write the ad prompt. Try again.";
const START_FAILED = "Couldn't start your ad. Try again.";
// `messageForError` says this when it doesn't know the cause.
const UNKNOWN = "Something went wrong";

const uploadIds = (list: readonly AdAsset[]) => list.flatMap((item) => (item.uploadId ? [item.uploadId] : []));

/** The brief of everything in the composer, in Pixelbin's sections. */
export function briefFor(state: ComposerState): string {
  const { galleryTemplate, format, hook, setting, product, avatar, references, userPrompt } = state;
  return buildBrief({ galleryTemplate, format, hook, setting, product, avatar, references, userPrompt });
}

/** What the backend needs to write the ad prompt. Callers check `generateBlocker` first, so a missing product throws. */
export function advertisementBody(state: ComposerState, model: PublicModel): WritePromptBody {
  const { product, avatar, galleryTemplate } = state;
  if (!product) throw new Error("Add your product first.");
  const body: WritePromptBody = {
    mode: "advertisement",
    brief: briefFor(state),
    duration: state.settings.duration,
    charactersLimit: promptLimit(model),
    productUploadId: product.uploadId,
    referenceUploadIds: uploadIds(state.references),
  };
  // The template's own character has no upload until Generate makes one.
  if (avatar && "uploadId" in avatar) body.avatarUploadId = avatar.uploadId;
  const video = galleryTemplate ? galleryVideoUrl(galleryTemplate) : "";
  if (video) body.templateVideoUrl = video;
  return body;
}

/** What the backend needs to fit the applied template's recipe to the user's product and avatar; null without one. */
export function adaptBody(state: ComposerState, model: PublicModel): AdaptPromptBody | null {
  const { baseline, product, avatar } = state;
  if (!baseline) return null;
  const body: AdaptPromptBody = {
    mode: "adapt",
    prompt: baseline.prompt,
    charactersLimit: Math.min(promptLimit(model), ADAPT_LIMIT),
  };
  if (product) {
    body.productUploadId = product.uploadId;
    body.productName = product.name;
    if (product.description) body.productDescription = product.description;
  }
  if (avatar && "uploadId" in avatar) {
    body.avatarUploadId = avatar.uploadId;
    body.avatarName = avatar.name;
    if (avatar.description) body.avatarDescription = avatar.description;
  }
  return body;
}

/** The job's reference images: the product (`@Image1`), the avatar (`@Image2`), then the references. */
export function adUploadIds(data: MarketingAdData): string[] {
  return [data.productUploadId, ...(data.avatar ? [data.avatar.uploadId] : []), ...data.referenceUploadIds];
}

/** "Mug · Unboxing", within the project title's limit. */
export function adTitle(state: ComposerState): string {
  const name = state.product?.name ?? "Product";
  return `${name} · ${state.format?.title ?? "Ad"}`.slice(0, TITLE_LIMIT);
}

/**
 * What to tell the user when writing, adapting or starting the ad failed, and whether Retry can help. `fallback` is
 * said when the cause is unknown.
 */
export function adErrorMessage(error: unknown, fallback = START_FAILED): { text: string; retry: boolean } {
  if (!(error instanceof ApiError)) return { text: fallback, retry: true };
  if (isSessionEnded(error)) return { text: messageForError(error), retry: false };
  if (error.status === 402 || error.code === "INSUFFICIENT_CREDITS")
    return { text: OUT_OF_CREDITS_MESSAGE, retry: false };
  if (error.code === "TOO_MANY_ACTIVE_JOBS") return { text: messageForError(error), retry: false };
  if (error.status === 429) return { text: RATE_LIMITED, retry: false };
  if (error.status === 503) return { text: UNAVAILABLE, retry: false };
  if (error.status === 502) return { text: PROMPT_FAILED, retry: true };
  const known = messageForError(error);
  return { text: known === UNKNOWN ? fallback : known, retry: true };
}
