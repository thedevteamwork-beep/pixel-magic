import { galleryTemplates } from "@/components/marketing/templates";
import type { JobView } from "@/lib/api/types";
import type { AdProduct } from "@/types/marketing";
import { galleryProductUrl, galleryVideoUrl } from "./gallery";

/** How long a sample "render" takes, so the waiting screen can be tried without spending credits. */
export const SAMPLE_RENDER_MS = 6000;

/** Sample mode is on with `?sample=1`. */
export function isSampleMode(params: URLSearchParams): boolean {
  return params.get("sample") === "1";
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
