import { describe, expect, it } from "vitest";
import { galleryTemplates } from "@/components/marketing/templates";
import { galleryVideoUrl } from "./gallery";
import { SAMPLE_RENDER_MS, isSampleMode, sampleAdVideoUrl, sampleProduct } from "./samples";

describe("sample mode", () => {
  it("is on only for sample=1", () => {
    expect(isSampleMode(new URLSearchParams("sample=1"))).toBe(true);
    expect(isSampleMode(new URLSearchParams("sample=0"))).toBe(false);
    expect(isSampleMode(new URLSearchParams(""))).toBe(false);
    expect(SAMPLE_RENDER_MS).toBe(6000);
  });

  it("makes a product from a link", () => {
    const product = sampleProduct("https://shop.example/mug");
    expect(product.sourceUrl).toBe("https://shop.example/mug");
    expect(product.name).toBeTruthy();
    expect(product.url).toBeTruthy();
    expect(product.uploadId).toBeTruthy();
  });

  it("returns a template's preview video, else the first one's", () => {
    const second = galleryTemplates[1];
    expect(sampleAdVideoUrl(second.templateKey)).toBe(galleryVideoUrl(second));
    expect(sampleAdVideoUrl()).toBe(galleryVideoUrl(galleryTemplates[0]));
    expect(sampleAdVideoUrl("nope")).toBe(galleryVideoUrl(galleryTemplates[0]));
  });
});
