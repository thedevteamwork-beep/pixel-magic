import { galleryTemplates } from "@/components/marketing/templates";
import type { FieldSchema, JobView, PublicModel } from "@/lib/api/types";
import type { AdProduct } from "@/types/marketing";
import { referenceVideoModels } from "./api";
import { galleryProductUrl, galleryVideoUrl } from "./gallery";

/** How long a sample "render" takes, so the waiting screen can be tried without spending credits. */
export const SAMPLE_RENDER_MS = 6000;

/** Sample mode is on with `?sample=1`. */
export function isSampleMode(params: URLSearchParams): boolean {
  return params.get("sample") === "1";
}

/** The price sample mode shows for one ad made with the sample model; nothing is charged. */
export const SAMPLE_AD_CREDITS = 60;

const choice = (values: string[], fallback: string): FieldSchema => ({
  type: "string",
  description: "Choice",
  enum: values,
  default: fallback,
});

/**
 * A stand-in reference-to-video model (Seedance 2.5's settings), for sample mode when the backend lists none: the full
 * composer shows and Recreate runs end to end. Its key is its own, so it is never mistaken for a real model.
 */
export const SAMPLE_VIDEO_MODEL: PublicModel = {
  key: "sample_seedance25",
  plugin: "sample",
  operation: "generate",
  name: "Seedance 2.5",
  kind: "video",
  category: ["reference-to-video"],
  description: "Sample model",
  credits: { min: SAMPLE_AD_CREDITS, max: SAMPLE_AD_CREDITS },
  input: {
    prompt: { type: "string", description: "Prompt", required: true, maxLength: 2500 },
    reference_images: {
      type: "image",
      description: "Reference images",
      required: false,
      maxItems: 4,
      supportedContentTypes: ["image/png", "image/jpeg"],
    },
    resolution: choice(["720p", "480p"], "720p"),
    duration: choice(
      Array.from({ length: 12 }, (_, index) => String(index + 4)),
      "8",
    ),
    aspect_ratio: choice(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"], "9:16"),
    audio: { type: "boolean", description: "Sound", default: false },
  },
};

/** The models with the sample model added when none takes reference photos (sample mode only). */
export function withSampleModel(models: PublicModel[]): PublicModel[] {
  return referenceVideoModels(models).length > 0 ? models : [...models, SAMPLE_VIDEO_MODEL];
}

export function isSampleModel(model: PublicModel | undefined): boolean {
  return model?.key === SAMPLE_VIDEO_MODEL.key;
}

/** A product as if imported from `url`, without calling the backend. */
export function sampleProduct(url: string): AdProduct {
  const template = galleryTemplates.find((t) => t.productReference) ?? galleryTemplates[0];
  return {
    projectId: "sample-product",
    uploadId: "sample-upload",
    url: galleryProductUrl(template),
    name: "Sample product",
    description: "A sample product, shown so you can try the studio.",
    sourceUrl: url,
  };
}

/** The template's preview video, else the first gallery template's. */
export function sampleAdVideoUrl(templateKey?: string): string {
  const template = galleryTemplates.find((t) => t.templateKey === templateKey) ?? galleryTemplates[0];
  return galleryVideoUrl(template);
}

/** The template's recipe "adapted" to the product without calling the backend, so the flow can be tried. */
export function sampleAdaptedPrompt(prompt: string, productName?: string): string {
  return productName ? `${prompt}\n\nThe product shown is @Image1 (${productName}).` : prompt;
}

/** A stand-in job for a sample ad, running until `finishedSampleJob` replaces it. */
export function sampleAdJob(p: {
  projectId: string;
  model: string;
  input: Record<string, unknown>;
  createdAt: string;
}): JobView {
  return {
    jobId: `${p.projectId}-job`,
    projectId: p.projectId,
    status: "submitted",
    model: p.model,
    input: p.input,
    creditCost: 0,
    createdAt: p.createdAt,
    completedAt: null,
    outputs: [],
  };
}

/** The sample job done, with the template's preview video as its result. */
export function finishedSampleJob(job: JobView, templateKey: string | undefined, completedAt: string): JobView {
  return {
    ...job,
    status: "completed",
    completedAt,
    outputs: [{ index: 0, mimeType: "video/mp4", url: sampleAdVideoUrl(templateKey) }],
  };
}
