import { newIdempotencyKey, type ApiClient } from "@/lib/api/client";
import type { FieldSchema, JobView, ProjectList, ProjectView, PublicModel } from "@/lib/api/types";
import { ESTIMATE_PROMPT, placeholderUploadId } from "@/lib/generate/estimate";
import { pollJob } from "@/lib/generate/pollJob";
import type {
  AdAvatar,
  AdProduct,
  AdSettings,
  MarketingAdData,
  MarketingProjectType,
  PromptPreset,
  SavedAd,
} from "@/types/marketing";

const SEEDANCE_KEY = "seedance25_generate";
const DEFAULT_PROMPT_LIMIT = 5000;
// Room kept free for the image tokens added to the prompt.
const PROMPT_HEADROOM = 200;
const PAGE_SIZE = 24;
// A prompt takes about 10 to 40 seconds, so a poll every 2 seconds shows it soon after it is written.
const PROMPT_POLL_MS = 2000;

export type WritePromptBody = {
  mode: "advertisement";
  brief: string;
  duration: string;
  charactersLimit: number;
  productUploadId: string;
  avatarUploadId?: string;
  referenceUploadIds: string[];
  templateVideoUrl?: string;
};

export type AdaptPromptBody = {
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

/** Starts a prompt job (free: no credits) and waits for the text Gemini writes. */
async function runPromptJob(
  api: ApiClient,
  operation: "advertisement" | "adapt",
  input: Record<string, unknown>,
  signal?: AbortSignal,
  onStarted?: (jobId: string) => void,
): Promise<string> {
  const job = await api.post<JobView>(
    `/v1/jobs/marketingPrompt/${operation}`,
    { input },
    { idempotencyKey: newIdempotencyKey(), signal },
  );
  // Told before the wait, so the caller can keep the id if the user leaves before the prompt is written.
  onStarted?.(job.jobId);
  const done = await pollJob(job.jobId, {
    get: (path, opts) => api.get<JobView>(path, opts),
    intervalMs: PROMPT_POLL_MS,
    signal,
  });
  if (!done.text) throw new Error("The ad prompt came back empty.");
  return done.text;
}

/** A photo field takes a list of upload ids; a field left out is left off. */
export function writeAdPrompt(
  api: ApiClient,
  body: WritePromptBody,
  signal?: AbortSignal,
  onStarted?: (jobId: string) => void,
): Promise<string> {
  const input: Record<string, unknown> = {
    brief: body.brief,
    duration: body.duration,
    characters_limit: body.charactersLimit,
    product: [body.productUploadId],
  };
  if (body.avatarUploadId) input.avatar = [body.avatarUploadId];
  if (body.referenceUploadIds.length > 0) input.references = body.referenceUploadIds;
  if (body.templateVideoUrl) input.template_video_url = body.templateVideoUrl;
  return runPromptJob(api, "advertisement", input, signal, onStarted);
}

export function adaptAdPrompt(api: ApiClient, body: AdaptPromptBody, signal?: AbortSignal): Promise<string> {
  const input: Record<string, unknown> = { prompt: body.prompt, characters_limit: body.charactersLimit };
  if (body.productUploadId) input.product = [body.productUploadId];
  if (body.productName) input.product_name = body.productName;
  if (body.productDescription) input.product_description = body.productDescription;
  if (body.avatarUploadId) input.avatar = [body.avatarUploadId];
  if (body.avatarName) input.avatar_name = body.avatarName;
  if (body.avatarDescription) input.avatar_description = body.avatarDescription;
  return runPromptJob(api, "adapt", input, signal);
}

export async function importProduct(api: ApiClient, url: string): Promise<AdProduct> {
  const view = await api.post<ProjectView>("/v1/marketing/products/import", { url });
  const product = productFromView(view);
  if (!product) throw new Error("The product could not be read. Try another link.");
  return product;
}

export function listMarketing(api: ApiClient, type: MarketingProjectType, cursor?: string): Promise<ProjectList> {
  const query = `type=${type}&limit=${PAGE_SIZE}`;
  return api.get<ProjectList>(`/v1/projects?${query}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
}

export function createMarketing(
  api: ApiClient,
  type: MarketingProjectType,
  title: string,
  data: Record<string, unknown>,
): Promise<ProjectView> {
  return api.post<ProjectView>("/v1/projects", { type, title, data });
}

/** Starts an ad's video job inside its `marketing-ad` project. */
export function createAdJob(
  api: ApiClient,
  p: { model: PublicModel; projectId: string; input: Record<string, unknown>; idempotencyKey: string },
): Promise<JobView> {
  const path = `/v1/jobs/${encodeURIComponent(p.model.plugin)}/${encodeURIComponent(p.model.operation)}`;
  return api.post<JobView>(path, { input: p.input, projectId: p.projectId }, { idempotencyKey: p.idempotencyKey });
}

export function updateMarketing(
  api: ApiClient,
  id: string,
  patch: { title?: string; data?: Record<string, unknown> },
): Promise<ProjectView> {
  return api.patch<ProjectView>(`/v1/projects/${encodeURIComponent(id)}`, patch);
}

export function deleteMarketing(api: ApiClient, id: string): Promise<void> {
  return api.delete<void>(`/v1/projects/${encodeURIComponent(id)}`);
}

export function productFromView(v: ProjectView): AdProduct | null {
  const uploadId = str(v.data.uploadId);
  if (!uploadId || !v.upload) return null;
  const product: AdProduct = { projectId: v.projectId, uploadId, url: v.upload.url, name: v.title };
  const description = str(v.data.description);
  if (description) product.description = description;
  const sourceUrl = str(v.data.sourceUrl);
  if (sourceUrl) product.sourceUrl = sourceUrl;
  return product;
}

export function avatarFromView(v: ProjectView): AdAvatar | null {
  const uploadId = str(v.data.uploadId);
  if (!uploadId || !v.upload) return null;
  const avatar: AdAvatar = { projectId: v.projectId, uploadId, url: v.upload.url, name: v.title, source: "upload" };
  const description = str(v.data.description);
  if (description) avatar.description = description;
  return avatar;
}

export function presetFromView(v: ProjectView, kind: "hook" | "setting"): PromptPreset | null {
  const prompt = str(v.data.prompt);
  if (!prompt) return null;
  return {
    title: v.title,
    category: "Mine",
    description: str(v.data.description) ?? "",
    prompt,
    slug: `mine-${kind}-${v.projectId}`,
    mineId: v.projectId,
  };
}

const AVATAR_SOURCES = ["upload", "influencer", "preset", "template"];

function titledPrompt(value: unknown): { title: string; prompt: string } | undefined {
  return isRecord(value) && typeof value.title === "string" && typeof value.prompt === "string"
    ? { title: value.title, prompt: value.prompt }
    : undefined;
}

export function adFromView(v: ProjectView): SavedAd | null {
  const d = v.data;
  const model = str(d.model);
  const productProjectId = str(d.productProjectId);
  const productUploadId = str(d.productUploadId);
  if (!model || !productProjectId || !productUploadId) return null;
  const refs = d.referenceUploadIds;
  if (!Array.isArray(refs) || !refs.every((id) => typeof id === "string")) return null;

  const data: MarketingAdData = {
    productProjectId,
    productUploadId,
    referenceUploadIds: refs,
    userPrompt: str(d.userPrompt) ?? "",
    model,
  };
  const templateKey = str(d.templateKey);
  if (templateKey) data.templateKey = templateKey;
  const format = str(d.format);
  if (format) data.format = format;
  const hook = titledPrompt(d.hook);
  if (hook) data.hook = hook;
  const setting = titledPrompt(d.setting);
  if (setting) data.setting = setting;
  const a = d.avatar;
  if (
    isRecord(a) &&
    typeof a.name === "string" &&
    typeof a.uploadId === "string" &&
    AVATAR_SOURCES.includes(a.source as string)
  ) {
    data.avatar = {
      name: a.name,
      uploadId: a.uploadId,
      source: a.source as NonNullable<MarketingAdData["avatar"]>["source"],
    };
  }
  const promptJobId = str(d.promptJobId);
  if (promptJobId) data.promptJobId = promptJobId;
  const duration = str(d.duration);
  if (duration) data.duration = duration;
  const aspectRatio = str(d.aspectRatio);
  if (aspectRatio) data.aspectRatio = aspectRatio;
  const resolution = str(d.resolution);
  if (resolution) data.resolution = resolution;
  if (typeof d.audio === "boolean") data.audio = d.audio;

  return { projectId: v.projectId, title: v.title, data, createdAt: v.createdAt };
}

/** Video models with a reference images field, Seedance 2.5 first and the rest in list order. */
export function referenceVideoModels(models: PublicModel[]): PublicModel[] {
  const list = models.filter((m) => m.kind === "video" && m.input.reference_images?.type === "image");
  return [...list.filter((m) => m.key === SEEDANCE_KEY), ...list.filter((m) => m.key !== SEEDANCE_KEY)];
}

/** The longest prompt to ask for: the model's limit less room for the tokens added to it. */
export function promptLimit(model: PublicModel): number {
  const field = model.input.prompt;
  const max = field?.type === "string" ? field.maxLength : undefined;
  return (max ?? DEFAULT_PROMPT_LIMIT) - PROMPT_HEADROOM;
}

/** `wanted` when the field offers it, else the field's own default. */
function pick(field: FieldSchema | undefined, wanted: string | undefined): string | undefined {
  if (field?.type !== "string") return undefined;
  if (wanted !== undefined && (!field.enum || field.enum.includes(wanted))) return wanted;
  return field.default;
}

function settingValues(model: PublicModel, s: AdSettings): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  const duration = pick(model.input.duration, s.duration);
  if (duration !== undefined) values.duration = duration;
  const ratio = pick(model.input.aspect_ratio, s.aspectRatio);
  if (ratio !== undefined) values.aspect_ratio = ratio;
  const resolution = pick(model.input.resolution, s.resolution);
  if (resolution !== undefined) values.resolution = resolution;
  const audio = model.input.audio;
  if (audio?.type === "boolean") values.audio = s.audio ?? audio.default;
  return values;
}

/** The settings moved to `model`: values it offers stay, the rest take its defaults; audio only when it has audio. */
export function fitSettings(model: PublicModel, s: AdSettings): AdSettings {
  const next: AdSettings = {
    modelKey: model.key,
    duration: pick(model.input.duration, s.duration) ?? s.duration,
    aspectRatio: pick(model.input.aspect_ratio, s.aspectRatio) ?? s.aspectRatio,
  };
  const resolution = pick(model.input.resolution, s.resolution);
  if (resolution !== undefined) next.resolution = resolution;
  const audio = model.input.audio;
  if (audio?.type === "boolean") next.audio = s.audio ?? audio.default;
  return next;
}

function referenceField(model: PublicModel): { maxItems: number } | undefined {
  const field = model.input.reference_images;
  return field?.type === "image" ? field : undefined;
}

export function adJobInput(
  model: PublicModel,
  p: { prompt: string; uploadIds: string[]; settings: AdSettings },
): Record<string, unknown> {
  const input: Record<string, unknown> = { prompt: p.prompt, ...settingValues(model, p.settings) };
  const field = referenceField(model);
  if (field) input.reference_images = p.uploadIds.slice(0, field.maxItems);
  return input;
}

export function adEstimateBody(
  model: PublicModel,
  settings: AdSettings,
  uploadCount: number,
): { plugin: string; operation: string; input: Record<string, unknown> } {
  const input: Record<string, unknown> = { prompt: ESTIMATE_PROMPT, ...settingValues(model, settings) };
  const field = referenceField(model);
  if (field) {
    const count = Math.min(uploadCount, field.maxItems);
    input.reference_images = Array.from({ length: count }, (_, i) => placeholderUploadId(i));
  }
  return { plugin: model.plugin, operation: model.operation, input };
}
