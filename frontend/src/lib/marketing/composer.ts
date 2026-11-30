import { adFormats } from "@/components/marketing/templates";
import type {
  AdAsset,
  AdAvatar,
  AdFormat,
  AdProduct,
  AdSettings,
  GalleryTemplate,
  MarketingAdData,
  PromptPreset,
  SavedAd,
} from "@/types/marketing";
import type { PublicModel } from "@/lib/api/types";
import { referenceCap } from "./assets";
import { findGalleryTemplate, formatForType, galleryCharacterUrl } from "./gallery";
import { imageTokenAssignments, retokenizePrompt } from "./tokens";

/** The applied template's own character, before Generate uploads it. */
export type TemplateAvatar = { url: string; name: string; source: "template" };

export type ComposerState = {
  product?: AdProduct;
  avatar?: AdAvatar | TemplateAvatar;
  references: AdAsset[];
  userPrompt: string;
  format?: AdFormat;
  hook?: PromptPreset;
  setting?: PromptPreset;
  galleryTemplate?: GalleryTemplate;
  // The template's own prompt and character, to tell when the prompt still needs adapting.
  baseline?: { prompt: string; avatarUrl?: string };
  lastAdapted?: string;
  settings: AdSettings;
};

const TEMPLATE_DURATION = "8";

export function initialComposer(settings: AdSettings): ComposerState {
  return { references: [], userPrompt: "", settings };
}

/** The template's character as an avatar, or none when the template has no character. */
export function templateAvatar(t: GalleryTemplate): TemplateAvatar | undefined {
  const url = galleryCharacterUrl(t);
  return url ? { url, name: t.title, source: "template" } : undefined;
}

export function applyTemplate(state: ComposerState, t: GalleryTemplate): ComposerState {
  const avatar = templateAvatar(t);
  return {
    ...state,
    userPrompt: t.prompt,
    format: formatForType(t.type),
    settings: { ...state.settings, duration: TEMPLATE_DURATION },
    avatar,
    galleryTemplate: t,
    baseline: { prompt: t.prompt, avatarUrl: avatar?.url },
    lastAdapted: undefined,
  };
}

export function needsAdapt(state: ComposerState): boolean {
  const { baseline } = state;
  if (!baseline) return false;
  if (state.userPrompt !== baseline.prompt && state.userPrompt !== state.lastAdapted) return false;
  return Boolean(state.product) || state.avatar?.url !== baseline.avatarUrl;
}

export function restoreTemplateAvatar(state: ComposerState): ComposerState {
  const t = state.galleryTemplate;
  if (!t || !state.baseline) return state;
  return { ...state, avatar: templateAvatar(t), userPrompt: state.baseline.prompt, lastAdapted: undefined };
}

/** Drops the newest reference photos past the model's cap; `cap` is set only when some were dropped. */
export function fitReferences(
  state: ComposerState,
  model: PublicModel | undefined,
): { composer: ComposerState; cap?: number } {
  if (!model) return { composer: state };
  const cap = referenceCap(model, Boolean(state.avatar));
  if (state.references.length <= cap) return { composer: state };
  return { composer: { ...state, references: state.references.slice(0, cap) }, cap };
}

/**
 * After the photos change, renumbers the `@ImageN` mentions in the prompt, the last adapted text and the template's
 * recipe, so each still points at the same photo and an untouched prompt still counts as unedited. A change that set
 * the prompt itself is left alone; the baseline is a new object only when its text moved.
 */
export function renumberTokens(before: ComposerState, after: ComposerState): ComposerState {
  if (after.userPrompt !== before.userPrompt) return after;
  const from = imageTokenAssignments(before);
  const to = imageTokenAssignments(after);
  const renumber = (text: string) => retokenizePrompt(text, from, to);
  const userPrompt = renumber(after.userPrompt);
  const lastAdapted = after.lastAdapted === undefined ? undefined : renumber(after.lastAdapted);
  let baseline = after.baseline;
  const recipe = baseline && renumber(baseline.prompt);
  if (baseline && recipe !== undefined && recipe !== baseline.prompt) baseline = { ...baseline, prompt: recipe };
  if (userPrompt === after.userPrompt && lastAdapted === after.lastAdapted && baseline === after.baseline) return after;
  return { ...after, userPrompt, lastAdapted, baseline };
}

export function changeFormat(state: ComposerState, f?: AdFormat): ComposerState {
  return { ...state, format: f, galleryTemplate: undefined };
}

// Callers check `adBlocker` first, so a missing product is a bug.
export function adData(state: ComposerState): MarketingAdData {
  const { product, avatar, settings } = state;
  if (!product) throw new Error("Add your product first.");
  const data: MarketingAdData = {
    productProjectId: product.projectId,
    productUploadId: product.uploadId,
    referenceUploadIds: state.references.flatMap((r) => (r.uploadId ? [r.uploadId] : [])),
    userPrompt: state.userPrompt,
    model: settings.modelKey,
  };
  if (state.galleryTemplate) data.templateKey = state.galleryTemplate.templateKey;
  if (state.format) data.format = state.format.title;
  if (state.hook) data.hook = { title: state.hook.title, prompt: state.hook.prompt };
  if (state.setting) data.setting = { title: state.setting.title, prompt: state.setting.prompt };
  // A template avatar has no upload until Generate uploads it.
  if (avatar && "uploadId" in avatar) {
    data.avatar = { name: avatar.name, uploadId: avatar.uploadId, source: avatar.source };
  }
  if (settings.duration) data.duration = settings.duration;
  if (settings.aspectRatio) data.aspectRatio = settings.aspectRatio;
  if (settings.resolution) data.resolution = settings.resolution;
  if (settings.audio !== undefined) data.audio = settings.audio;
  return data;
}

function savedPreset(kind: "hook" | "setting", v: { title: string; prompt: string }): PromptPreset {
  return { title: v.title, category: "Saved", description: "", prompt: v.prompt, slug: `saved-${kind}-${v.title}` };
}

/** True when `uploadId` is already held by a slot other than `slot` (any reference counts for "reference"), so adding it would send the same upload twice. */
export function uploadInUse(
  composer: ComposerState,
  uploadId: string,
  slot: "product" | "avatar" | "reference",
): boolean {
  if (slot !== "product" && composer.product?.uploadId === uploadId) return true;
  const avatar = composer.avatar;
  if (slot !== "avatar" && avatar && "uploadId" in avatar && avatar.uploadId === uploadId) return true;
  return composer.references.some((r) => r.uploadId === uploadId);
}

function restoredAvatarUrl(d: MarketingAdData, avatars: readonly AdAsset[]): string {
  const saved = avatars.find((a) => a.uploadId === d.avatar?.uploadId);
  if (saved) return saved.url;
  const template = d.avatar?.source === "template" && d.templateKey ? findGalleryTemplate(d.templateKey) : undefined;
  return template ? galleryCharacterUrl(template) : "";
}

/** Restores the composer of a saved ad; `avatars` (the saved ones) give the avatar its image link back. */
export function composerFromAd(ad: SavedAd, product?: AdProduct, avatars: readonly AdAsset[] = []): ComposerState {
  const d = ad.data;
  const settings: AdSettings = { modelKey: d.model, duration: d.duration ?? "", aspectRatio: d.aspectRatio ?? "" };
  if (d.resolution !== undefined) settings.resolution = d.resolution;
  if (d.audio !== undefined) settings.audio = d.audio;
  return {
    product,
    // The ad stores no image link: it comes from the saved avatars, or the template's character; else it stays empty.
    avatar: d.avatar ? { ...d.avatar, url: restoredAvatarUrl(d, avatars) } : undefined,
    references: d.referenceUploadIds.map((uploadId, i) => ({ url: "", name: `Reference ${i + 1}`, uploadId })),
    userPrompt: d.userPrompt,
    format: d.format ? adFormats.find((f) => f.title === d.format) : undefined,
    hook: d.hook ? savedPreset("hook", d.hook) : undefined,
    setting: d.setting ? savedPreset("setting", d.setting) : undefined,
    galleryTemplate: d.templateKey ? findGalleryTemplate(d.templateKey) : undefined,
    settings,
  };
}
