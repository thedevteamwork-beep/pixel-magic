import { galleryTemplates } from "@/components/marketing/templates";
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
