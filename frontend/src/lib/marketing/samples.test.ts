import { describe, expect, it } from "vitest";
import { galleryTemplates } from "@/components/marketing/templates";
import { galleryVideoUrl } from "./gallery";
import {
  SAMPLE_RENDER_MS,
  finishedSampleJob,
  isSampleMode,
  sampleAdJob,
  sampleAdVideoUrl,
  sampleAdaptedPrompt,
  sampleProduct,
} from "./samples";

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

describe("sample ads", () => {
  it("adapts a recipe to the product without a call", () => {
    const adapted = sampleAdaptedPrompt("A woman holds a jar.", "Mug");
    expect(adapted).toContain("A woman holds a jar.");
    expect(adapted).toContain("@Image1 (Mug)");
    expect(sampleAdaptedPrompt("A woman holds a jar.")).toBe("A woman holds a jar.");
  });

  it("makes a running job that finishes with the template's preview video", () => {
    const job = sampleAdJob({ projectId: "sample-1", model: "m", input: { prompt: "p" }, createdAt: "t0" });
    expect(job).toMatchObject({ projectId: "sample-1", status: "submitted", model: "m", outputs: [], creditCost: 0 });
    const second = galleryTemplates[1];
    const done = finishedSampleJob(job, second.templateKey, "t1");
    expect(done.status).toBe("completed");
    expect(done.completedAt).toBe("t1");
    expect(done.outputs).toEqual([{ index: 0, mimeType: "video/mp4", url: galleryVideoUrl(second) }]);
  });
});
