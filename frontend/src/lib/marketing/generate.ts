import { mediaPath } from "@/constants/media";
import { ApiError } from "@/lib/api/client";
import type { PublicModel } from "@/lib/api/types";
import { isSessionEnded, messageForError, OUT_OF_CREDITS_MESSAGE } from "@/lib/generate/messages";
import { JobFailedError } from "@/lib/generate/pollJob";
import type { AdAsset, MarketingAdData, SavedAd } from "@/types/marketing";
import { promptLimit, type AdaptPromptBody, type WritePromptBody } from "./api";
import { buildBrief } from "./brief";
import { adData, type ComposerState } from "./composer";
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

/** What the backend needs to write the ad prompt. Callers check `adBlocker` first, so a missing product throws. */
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
  if (video) body.templateVideoUrl = mediaPath(video);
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
  // The template's own character is the recipe's, so it isn't sent, even once Review or Generate uploaded it.
  if (avatar && avatar.source !== "template" && "uploadId" in avatar) {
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
  // The prompt job ran and failed (Gemini said no, or timed out): writing it again can work.
  if (error instanceof JobFailedError) return { text: PROMPT_FAILED, retry: true };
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

/**
 * One Generate and its Retries. It remembers what it already made, so a Retry of the same request never makes a second
 * project, writes a second prompt or starts a second job: the job keeps its idempotency key.
 */
export type AdAttempt = {
  /** What was asked for (`adRequest`); a different request starts a new attempt. */
  request: string;
  /** The job's idempotency key; none after the server refused the job, so the next try gets a new one. */
  key?: string;
  /** The prompt already written for this request. */
  prompt?: string;
  /** The ad's project, once saved. */
  ad?: SavedAd;
};

// A 4xx means the server refused the request, so nothing was created and the key can go.
// Anything else (network, 5xx) may have created the job, so a retry must reuse the key.
function isClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

/** A fingerprint of what the user asked for: the model, the ad's data, the brief and a reviewed prompt. */
export function adRequest(state: ComposerState, model: PublicModel, reviewed?: string): string {
  return JSON.stringify({ model: model.key, data: adData(state), brief: briefFor(state), reviewed: reviewed ?? null });
}

/** The attempt a Generate goes on with: the saved one for the same request, else a new one; with a key either way. */
export function continueAttempt(
  saved: AdAttempt | null,
  request: string,
  newKey: () => string,
): AdAttempt & { key: string } {
  const attempt = saved?.request === request ? saved : { request };
  return attempt.key ? { ...attempt, key: attempt.key } : { ...attempt, key: newKey() };
}

/** What a failed attempt keeps for a Retry: everything, unless the server refused it (4xx); then not the key. */
export function keepAfterFailure(attempt: AdAttempt, error: unknown): AdAttempt {
  if (!isClientError(error)) return attempt;
  const kept: AdAttempt = { request: attempt.request };
  if (attempt.prompt !== undefined) kept.prompt = attempt.prompt;
  if (attempt.ad) kept.ad = attempt.ad;
  return kept;
}
