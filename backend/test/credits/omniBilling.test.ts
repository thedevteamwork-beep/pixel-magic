import { describe, expect, it } from "vitest";
import { geminiOmniFlashGenerate as omni } from "../../src/models/plugins/geminiOmniFlash/generate/index.js";
import { INPUT_SECOND_WEIGHT } from "../../src/models/vertexOmniModel.js";

const facts = (
  duration: string,
  uploads: Record<string, number>,
  referenceVideoSeconds?: number,
) =>
  omni.billingInputs({
    options: omni.options.parse({ duration }),
    uploadCount: Object.values(uploads).reduce((a, b) => a + b, 0),
    uploads,
    ...(referenceVideoSeconds === undefined ? {} : { referenceVideoSeconds }),
  });

describe("Gemini Omni bills a reference video as input tokens", () => {
  it("an input second weighs 1/8 of an output second ($1.50 vs $12 per 1M tokens)", () =>
    expect(INPUT_SECOND_WEIGHT).toBe(1.5 / 12));

  it("no reference video: duration is the output seconds", () => {
    const f = facts("5", {});
    expect(f.duration).toBe(5);
    expect(f.video).toBe(false);
  });

  it("a 10 s clip with 5 s of output: 5 + 0.125 x 10 = 6.25", () => {
    const f = facts("5", { reference_videos: 1 }, 10);
    expect(f.duration).toBe(6.25);
    expect(f.video).toBe(true);
  });

  it("images are not metered", () =>
    expect(facts("5", { reference_images: 10 }).duration).toBe(5));

  it("a reference video whose length was not measured adds nothing", () =>
    expect(facts("5", { reference_videos: 1 }).duration).toBe(5));
});
