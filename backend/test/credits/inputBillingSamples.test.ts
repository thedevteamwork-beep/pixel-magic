import { describe, expect, it } from "vitest";
import {
  MAX_BILLING_SAMPLES,
  billingSamples,
} from "../../src/credits/billingSamples.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { priceTier } from "../../src/credits/tieredCredits.js";
import { getOperation } from "../../src/models/registry.js";

// The startup pricing check must reach every new tier: a job with and without a reference video, and with 0 and
// several input images, each priced above 0 and within the sample budget.
describe.each([
  ["seedance2", "video"],
  ["seedance2Fast", "video"],
  ["seedance25", "video"],
  ["seedance25Flash", "video"],
  ["kling4", "video"],
  ["seedream55", "input_images"],
  ["seedream5Pro", "input_images"],
  ["grokImagineImage", "input_images"],
  ["grokImagine15", "references"],
  ["grokImagine15", "input_images"],
  ["gpt2", "input_images"],
  ["gpt25Flare", "input_images"],
  ["gpt25Sunburst", "input_images"],
  ["krea2", "image"],
  ["flux2Pro", "image"],
] as const)("%s samples", (plugin, fact) => {
  const model = getOperation(plugin, "generate")!;
  const samples = billingSamples(model);

  it("stays within the budget", () => {
    expect(samples.length).toBeLessThanOrEqual(MAX_BILLING_SAMPLES);
  });

  it(`covers ${fact} both absent and present`, () => {
    const values = new Set(samples.map((s) => Boolean(s[fact])));
    expect(values).toEqual(new Set([true, false]));
  });

  it("prices every sample above 0", () => {
    const entry = DEFAULT_TIERED_CREDIT_MAPPING[model.key]!;
    for (const facts of samples) {
      expect(priceTier(entry, facts).total).toBeGreaterThan(0);
    }
  });
});

// The with-video tiers price `duration` = output + reference-video seconds, so the samples must carry a nonzero clip length.
describe.each(["seedance2", "seedance2Fast", "seedance25", "seedance25Flash", "kling4"])(
  "%s with-video samples fold the clip's seconds into duration",
  (plugin) => {
    const model = getOperation(plugin, "generate")!;
    const samples = billingSamples(model);

    it("measures reference videos for the samples", () => {
      expect(model.pricedByReferenceVideoLength).toBe(true);
    });

    it("has with-video samples whose duration exceeds any output length", () => {
      const withVideo = samples.filter((s) => s.video === true);
      const without = samples.filter((s) => s.video === false);
      expect(withVideo.length).toBeGreaterThan(0);
      const maxOutput = Math.max(...without.map((s) => Number(s.duration)));
      expect(
        Math.max(...withVideo.map((s) => Number(s.duration))),
      ).toBeGreaterThan(maxOutput);
    });
  },
);
