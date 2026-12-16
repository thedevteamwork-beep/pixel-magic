import { describe, expect, it } from "vitest";
import { modelBase } from "../../src/models/modelBase.js";
import type { ModelBaseConfig } from "../../src/models/modelBase.js";
import type { ModelSchema } from "../../src/models/types.js";
import { SUPPORTED_UNITS } from "../../src/credits/units.js";
import { totalMegapixels } from "../../src/lib/imageSize.js";
import { validateCreditMapping } from "../../src/credits/tieredCredits.js";
import { estimateCredits } from "../../src/services/credits/estimate.js";
import type { ModelDefinition } from "../../src/models/types.js";

const upload = (
  type: "image" | "video" | "audio",
  maxItems: number,
  types: string[],
) => ({
  type,
  description: type,
  required: false,
  maxItems,
  supportedContentTypes: types,
});

function schemaWith(units: ModelSchema["billing"]["units"]): ModelSchema {
  return {
    info: {
      name: "refs_generate",
      displayName: "Refs",
      kind: "video",
      category: [],
      description: "test",
    },
    input: {
      prompt: { type: "string", description: "p", required: true },
      image: upload("image", 1, ["image/png"]),
      reference_images: upload("image", 4, ["image/png"]),
      reference_videos: upload("video", 3, ["video/mp4"]),
      reference_audio: upload("audio", 3, ["audio/wav"]),
    },
    output: { description: "video", mimeTypes: ["video/mp4"] },
    billing: { units },
  };
}

const base = (
  units: ModelSchema["billing"]["units"],
  extra: Partial<ModelBaseConfig> = {},
) =>
  modelBase(
    {
      plugin: "refs",
      operation: "generate",
      schema: schemaWith(units),
      ...extra,
    },
    30,
  );

// How the Seedance models and Kling 4 fold the reference video's seconds into `duration`.
const foldedDuration: Partial<ModelBaseConfig> = {
  pricedByReferenceVideoLength: true,
  billing: ({ options, uploads, referenceVideoSeconds }) => {
    const video = (uploads.reference_videos ?? 0) > 0;
    return {
      ...options,
      video,
      duration: 5 + (video ? (referenceVideoSeconds ?? 0) : 0),
    };
  },
};

const args = { options: {}, uploadCount: 0 };

describe("default billing: the image fact is per field", () => {
  const model = base(["images"]);

  it("is false for a video-only or audio-only job", () => {
    expect(
      model.billingInputs({
        ...args,
        uploadCount: 2,
        uploads: { reference_videos: 1, reference_audio: 1 },
      }),
    ).toMatchObject({ image: false });
  });

  it("is true when the start image or the reference images have an upload", () => {
    const cases: Record<string, number>[] = [
      { image: 1 },
      { reference_images: 2 },
    ];
    for (const uploads of cases) {
      expect(
        model.billingInputs({ ...args, uploadCount: 1, uploads }),
      ).toMatchObject({ image: true });
    }
  });

  it("treats a call without uploads as none", () => {
    expect(model.billingInputs(args)).toMatchObject({ image: false });
  });
});

describe("units added for a model that declares them", () => {
  it("adds none of them to a model that declares none", () => {
    const facts = base(["images"]).billingInputs({
      ...args,
      uploads: { image: 1 },
      referenceVideoSeconds: 9,
      inputMegapixels: 2,
    });
    expect(facts).not.toHaveProperty("input_images");
    expect(facts).not.toHaveProperty("input_megapixels");
  });

  it("input_images sums the image fields only", () => {
    const model = base(["input_images"]);
    expect(
      model.billingInputs({
        ...args,
        uploads: {
          image: 1,
          reference_images: 3,
          reference_videos: 2,
          reference_audio: 1,
        },
      }),
    ).toMatchObject({ input_images: 4 });
  });

  it("input_images can be stood in for by an estimate", () => {
    const model = base(["input_images"]);
    expect(
      model.billingInputs({ ...args, uploads: {}, inputImages: 5 }),
    ).toMatchObject({ input_images: 5 });
  });

  it("input_megapixels carries the measure, 0 when none", () => {
    const model = base(["input_megapixels"]);
    expect(
      model.billingInputs({ ...args, inputMegapixels: 2.5 }),
    ).toMatchObject({ input_megapixels: 2.5 });
    expect(model.billingInputs(args)).toMatchObject({ input_megapixels: 0 });
  });

  it("a model priced by its reference videos folds their seconds into duration", () => {
    const model = base(["duration"], foldedDuration);
    expect(
      model.billingInputs({
        ...args,
        uploads: { reference_videos: 1 },
        referenceVideoSeconds: 10,
      }),
    ).toMatchObject({ duration: 15, video: true });
    expect(model.billingInputs({ ...args, uploads: {} })).toMatchObject({
      duration: 5,
      video: false,
    });
    // Seconds given without a reference video are not billed.
    expect(
      model.billingInputs({ ...args, uploads: {}, referenceVideoSeconds: 10 }),
    ).toMatchObject({ duration: 5, video: false });
  });

  it("sets the flags only for the models that need a measurement", () => {
    expect(base(["images"]).pricedByReferenceVideoLength).toBe(false);
    expect(base(["images"]).pricedByInputMegapixels).toBe(false);
    expect(
      base(["duration"], foldedDuration).pricedByReferenceVideoLength,
    ).toBe(true);
    expect(base(["input_megapixels"]).pricedByInputMegapixels).toBe(true);
    // input_images is counted from the upload ids: nothing is read.
    expect(base(["input_images"]).pricedByInputMegapixels).toBe(false);
  });

  it("names the units for the mapping", () => {
    expect(Object.keys(SUPPORTED_UNITS)).toEqual(
      expect.arrayContaining([
        "duration",
        "images",
        "input_images",
        "input_megapixels",
      ]),
    );
    expect(Object.keys(SUPPORTED_UNITS)).not.toContain("video_seconds");
  });
});

describe("estimateCredits with the new units", () => {
  const model = base(
    ["input_images", "duration", "input_megapixels"],
    foldedDuration,
  ) as unknown as ModelDefinition;
  const mapping = validateCreditMapping(
    {
      refs_generate: {
        tiers: [
          {
            name: "Basic",
            isDefault: true,
            credits: 1,
            meters: [
              { metric: "input_images", unitSize: 1, rate: 2, round: "ceil" },
              { metric: "duration", unitSize: 1, rate: 1, round: "ceil" },
              {
                metric: "input_megapixels",
                unitSize: 1,
                rate: 1,
                round: "ceil",
              },
            ],
          },
        ],
      },
    },
    // A model with the base's fields is enough for the validator.
    [{ ...model, key: "refs_generate", requestPrediction: undefined } as never],
  );
  const id = "11111111-1111-4111-8111-111111111111";
  const id2 = "22222222-2222-4222-8222-222222222222";
  const input = {
    prompt: "x",
    reference_images: [id, id2],
    reference_videos: [id],
  };

  it("counts input images from the upload ids and takes the other measures as given", () => {
    const priced = estimateCredits({ creditMapping: mapping }, model, input, {
      referenceVideoSeconds: 12.2,
      inputMegapixels: 1.1,
    });
    // 1 base + 2 images x 2 + ceil(5 + 12.2) + ceil(1.1)
    expect(priced.creditsPerJob).toBe(1 + 4 + 18 + 2);
    expect(priced.breakdown.map((b) => b.unit)).toEqual([
      "input_images",
      "duration",
      "input_megapixels",
    ]);
  });

  it("counts a measure left out as none, and inputImages stands in for the ids", () => {
    const priced = estimateCredits({ creditMapping: mapping }, model, input, {
      inputImages: 0,
    });
    // 1 base + 0 images + the 5 output seconds (no reference video seconds measured) + 0 megapixels
    expect(priced.creditsPerJob).toBe(1 + 5);
  });
});

describe("totalMegapixels", () => {
  it("sums the images and rounds up to 0.01", () => {
    expect(totalMegapixels([])).toBe(0);
    expect(
      totalMegapixels([
        { width: 1000, height: 1000 },
        { width: 1000, height: 1000 },
      ]),
    ).toBe(2);
    expect(totalMegapixels([{ width: 1001, height: 1000 }])).toBe(1.01);
    expect(totalMegapixels([{ width: 1010, height: 1001 }])).toBe(1.02);
  });
});
