import { describe, expect, it } from "vitest";
import { geminiOmniFlashGenerate as omni } from "../../src/models/plugins/geminiOmniFlash/generate/index.js";
import {
  CLIP_CREDITS_PER_SECOND,
  IMAGE_CREDITS,
  OUTPUT_CREDITS_PER_SECOND,
  inputSecondWeight,
} from "../../src/models/vertex/vertexOmniModel.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { priceTier } from "../../src/credits/tieredCredits.js";

const facts = (
  options: Record<string, unknown>,
  uploads: Record<string, number>,
  referenceVideoSeconds?: number,
) =>
  omni.billingInputs({
    options: omni.options.parse(options),
    uploadCount: Object.values(uploads).reduce((a, b) => a + b, 0),
    uploads,
    ...(referenceVideoSeconds === undefined ? {} : { referenceVideoSeconds }),
  });

/** What the job costs: the mapping's price, rounded up once. */
const credits = (
  options: Record<string, unknown>,
  uploads: Record<string, number> = {},
  referenceVideoSeconds?: number,
) =>
  Math.ceil(
    priceTier(
      DEFAULT_TIERED_CREDIT_MAPPING.geminiOmniFlash_generate!,
      facts(options, uploads, referenceVideoSeconds),
    ).total,
  );

describe("Gemini Omni input prices (fal: $1.50 per 1M tokens)", () => {
  it("a reference video second estimate rounds to 0.25 credits", () =>
    expect(CLIP_CREDITS_PER_SECOND).toBe(0.25));

  it("a reference image estimate is 1,120 tokens at fal's input-token rate", () => {
    const exact = (1120 * 1.5) / 1_000_000 / 0.034;
    expect(IMAGE_CREDITS).toBeGreaterThanOrEqual(exact);
    expect(IMAGE_CREDITS).toBeLessThan(0.06);
  });

  it("the weight keeps a clip second at the same credits at every resolution", () => {
    for (const [resolution, rate] of Object.entries(OUTPUT_CREDITS_PER_SECOND))
      expect(inputSecondWeight(resolution) * rate).toBeCloseTo(
        CLIP_CREDITS_PER_SECOND,
        10,
      );
  });

  it("the output rates here are the ones in the mapping", () => {
    const tiers = DEFAULT_TIERED_CREDIT_MAPPING.geminiOmniFlash_generate!.tiers;
    for (const [resolution, rate] of Object.entries(
      OUTPUT_CREDITS_PER_SECOND,
    )) {
      const duration = priceTier(
        { tiers },
        { ...facts({ resolution }, {}), input_images: 0, duration: 1 },
      );
      expect(duration.total).toBe(rate);
    }
  });
});

describe("Gemini Omni facts", () => {
  it("no reference video: duration is the output seconds", () => {
    const f = facts({ duration: "5" }, {});
    expect(f.duration).toBe(5);
    expect(f.video).toBe(false);
  });

  it("a clip adds its seconds at the resolution's weight", () => {
    const f = facts(
      { duration: "5", resolution: "720p" },
      { reference_videos: 1 },
      10,
    );
    expect(f.duration).toBeCloseTo(5 + 10 * inputSecondWeight("720p"), 10);
    expect(f.video).toBe(true);
  });

  it("the weight is smaller at higher resolutions", () => {
    expect(inputSecondWeight("360p")).toBeGreaterThan(
      inputSecondWeight("720p"),
    );
    expect(inputSecondWeight("720p")).toBeGreaterThan(
      inputSecondWeight("1080p"),
    );
    expect(inputSecondWeight("1080p")).toBeGreaterThan(inputSecondWeight("4k"));
  });

  it("a reference video whose length was not measured adds nothing", () =>
    expect(facts({ duration: "5" }, { reference_videos: 1 }).duration).toBe(5));

  it("counts the reference images", () =>
    expect(facts({ duration: "5" }, { reference_images: 4 }).input_images).toBe(
      4,
    ));
});

describe("Gemini Omni credits", () => {
  it("text only: the output seconds at the resolution's rate", () => {
    expect(credits({ duration: "8", resolution: "720p" })).toBe(20);
    expect(credits({ duration: "8", resolution: "360p" })).toBe(7);
    expect(credits({ duration: "8", resolution: "1080p" })).toBe(29);
    expect(credits({ duration: "8", resolution: "4k" })).toBe(58);
  });

  it("10 images add about 0.494 credits, rounded with the job total", () => {
    const f = facts(
      { duration: "8", resolution: "720p" },
      { reference_images: 10 },
    );
    expect(
      priceTier(DEFAULT_TIERED_CREDIT_MAPPING.geminiOmniFlash_generate!, f)
        .total,
    ).toBeCloseTo(8 * (0.0819 / 0.034) + 10 * IMAGE_CREDITS, 9);
    expect(
      credits({ duration: "8", resolution: "720p" }, { reference_images: 10 }),
    ).toBe(20);
  });

  it("a 10 s clip estimate adds 2.5 credits at every resolution", () => {
    for (const resolution of ["360p", "720p", "1080p", "4k"]) {
      const without = priceTier(
        DEFAULT_TIERED_CREDIT_MAPPING.geminiOmniFlash_generate!,
        facts({ duration: "8", resolution }, {}),
      ).total;
      const withClip = priceTier(
        DEFAULT_TIERED_CREDIT_MAPPING.geminiOmniFlash_generate!,
        facts({ duration: "8", resolution }, { reference_videos: 1 }, 10),
      ).total;
      expect(withClip - without).toBeCloseTo(10 * CLIP_CREDITS_PER_SECOND, 6);
    }
  });

  it("the most a job can add: 3 clips x 15 s and 10 images", () => {
    // 45 s x 0.2555 + 10 x 0.05 = 12 credits on top of the output.
    const extra =
      credits(
        { duration: "8", resolution: "720p" },
        { reference_images: 10, reference_videos: 3 },
        45,
      ) - 24;
    expect(extra).toBeLessThanOrEqual(13);
    expect(extra).toBeGreaterThanOrEqual(12);
  });
});
