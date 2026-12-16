import { describe, expect, it } from "vitest";
import {
  billingSamples,
  MAX_BILLING_SAMPLES,
} from "../../src/credits/billingSamples.js";
import { fluxSchnellGenerate as fluxSchnell } from "../../src/models/plugins/fluxSchnell/generate/index.js";
import { kling21Generate as kling21 } from "../../src/models/plugins/kling21/generate/index.js";
import {
  optionsValidator,
  uploadRules,
} from "../../src/models/schemaGenerator.js";
import type {
  BillingFacts,
  FieldSchema,
  ModelDefinition,
  ModelSchema,
} from "../../src/models/types.js";

/** A model with these inputs besides the prompt. Its facts are its options plus `uploads`. */
function testModel(input: Record<string, FieldSchema>): ModelDefinition {
  const schema: ModelSchema = {
    ...fluxSchnell.schema,
    info: { ...fluxSchnell.schema.info, name: "test-model" },
    input: { prompt: fluxSchnell.schema.input.prompt!, ...input },
  };
  return {
    ...fluxSchnell,
    key: "test-model",
    schema,
    uploads: uploadRules(schema),
    options: optionsValidator(schema),
    billingInputs: ({ options, uploadCount }) => ({
      ...(options as BillingFacts),
      uploads: uploadCount,
    }),
  };
}

const integer = (minimum: number, maximum: number): FieldSchema => ({
  type: "integer",
  description: "n",
  minimum,
  maximum,
  default: minimum,
});

/** Samples as sorted JSON strings, so a set of samples compares in any order. */
const asSet = (samples: BillingFacts[]) =>
  samples.map((s) => JSON.stringify(s)).sort();

describe("billingSamples", () => {
  it("kling21: every duration and aspect ratio, without and with an image", () => {
    const samples = billingSamples(kling21);
    const expected: BillingFacts[] = [];
    for (const image of [false, true]) {
      for (const duration of [5, 10]) {
        for (const aspect_ratio of ["9:16", "16:9", "1:1"]) {
          expected.push({ duration, aspect_ratio, image });
        }
      }
    }
    expect(asSet(samples)).toEqual(asSet(expected));
  });

  it("flux: every image size and image count, never an image", () => {
    const samples = billingSamples(fluxSchnell);
    expect(samples).toHaveLength(6 * 4);
    expect(new Set(samples.map((s) => s.images))).toEqual(
      new Set([1, 2, 3, 4]),
    );
    expect(new Set(samples.map((s) => s.image_size)).size).toBe(6);
    expect(samples.every((s) => s.image === false)).toBe(true);
  });

  it("gives each sample exactly the facts billingInputs gives a job", () => {
    for (const sample of billingSamples(kling21)) {
      const options = { duration: String(sample.duration) };
      const job = kling21.billingInputs({
        options: kling21.options.parse({
          ...options,
          aspect_ratio: sample.aspect_ratio,
        }),
        uploadCount: sample.image ? 1 : 0,
      });
      expect(sample).toEqual(job);
    }
  });

  it("takes a boolean both ways and an integer at every value from minimum to maximum", () => {
    const model = testModel({
      loop: { type: "boolean", description: "b", default: false },
      steps: integer(2, 4),
    });
    expect(asSet(billingSamples(model))).toEqual(
      asSet(
        [true, false].flatMap((loop) =>
          [2, 3, 4].map((steps) => ({ loop, steps, uploads: 0 })),
        ),
      ),
    );
  });

  it("takes a free-text string at its default, or leaves it out when it has none", () => {
    const model = testModel({
      seed: { type: "string", description: "s", default: "abc" },
      note: { type: "string", description: "n" },
    });
    expect(billingSamples(model)).toEqual([{ seed: "abc", uploads: 0 }]);
  });

  it("takes an enum at each value, and also left out when it has no default", () => {
    const model = testModel({
      size: {
        type: "string",
        description: "s",
        enum: ["s", "m"],
        default: "s",
      },
      style: { type: "string", description: "t", enum: ["a", "b"] },
    });
    expect(asSet(billingSamples(model))).toEqual(
      asSet([
        { size: "s", style: "a", uploads: 0 },
        { size: "s", style: "b", uploads: 0 },
        { size: "s", uploads: 0 },
        { size: "m", style: "a", uploads: 0 },
        { size: "m", style: "b", uploads: 0 },
        { size: "m", uploads: 0 },
      ]),
    );
  });

  it("never leaves out a required enum", () => {
    const model = testModel({
      style: {
        type: "string",
        description: "t",
        enum: ["a", "b"],
        required: true,
      },
    });
    expect(asSet(billingSamples(model))).toEqual(
      asSet([
        { style: "a", uploads: 0 },
        { style: "b", uploads: 0 },
      ]),
    );
  });

  it("takes a required free-text string at a sample text, never left out", () => {
    const model = testModel({
      negative_prompt: { type: "string", description: "n", required: true },
    });
    expect(billingSamples(model)).toEqual([
      { negative_prompt: "sample", uploads: 0 },
    ]);
  });

  it("takes every upload count from uploads.min to uploads.max, and never the prompt or the image field", () => {
    const model = testModel({
      photos: {
        type: "image",
        description: "p",
        required: false,
        maxItems: 3,
        supportedContentTypes: ["image/png"],
      },
    });
    expect(billingSamples(model)).toEqual([
      { uploads: 0 },
      { uploads: 1 },
      { uploads: 2 },
      { uploads: 3 },
    ]);
  });

  it("allows exactly MAX_BILLING_SAMPLES combinations", () => {
    // 500 x 100 = MAX_BILLING_SAMPLES.
    const model = testModel({ a: integer(1, 500), b: integer(1, 100) });
    expect(billingSamples(model)).toHaveLength(MAX_BILLING_SAMPLES);
  });

  it("throws, naming the model, above MAX_BILLING_SAMPLES combinations", () => {
    const model = testModel({ a: integer(1, 500), b: integer(1, 101) });
    expect(() => billingSamples(model)).toThrow(
      new RegExp(`test-model.*${MAX_BILLING_SAMPLES}`),
    );
  });

  it("throws quickly on a huge integer range instead of listing it", () => {
    const model = testModel({ a: integer(0, 1e12) });
    expect(() => billingSamples(model)).toThrow(
      new RegExp(`test-model.*${MAX_BILLING_SAMPLES}`),
    );
  });

  describe("per-field upload counts", () => {
    const upload = (maxItems: number, required = false): FieldSchema => ({
      type: "image",
      description: "u",
      required,
      maxItems,
      supportedContentTypes: ["image/png"],
    });
    const videos: FieldSchema = {
      type: "video",
      description: "v",
      required: false,
      maxItems: 3,
      supportedContentTypes: ["video/mp4"],
    };
    const audio: FieldSchema = { ...videos, type: "audio" };
    const perField = (model: ModelDefinition) => ({
      ...model,
      billingInputs: ({ uploads }: { uploads?: Record<string, number> }) => ({
        ...Object.fromEntries(
          Object.entries(uploads ?? {}).map(([k, v]) => [`n_${k}`, v]),
        ),
      }),
    });

    it("samples every field at 0, 1 and its maximum", () => {
      const model = perField(
        testModel({
          image: upload(1),
          reference_videos: videos,
          reference_audio: audio,
        }),
      );
      const samples = billingSamples(model);
      for (const field of ["image", "reference_videos", "reference_audio"]) {
        const seen = new Set(samples.map((s) => s[`n_${field}`]));
        expect(seen.has(0)).toBe(true);
        expect(seen.has(1)).toBe(true);
        expect(seen.has(field === "image" ? 1 : 3)).toBe(true);
      }
    });

    it("does not sample a count below a required field's minimum", () => {
      const model = perField(
        testModel({ image: upload(2, true), reference_videos: videos }),
      );
      const seen = new Set(billingSamples(model).map((s) => s.n_image));
      expect(seen).toEqual(new Set([1, 2]));
    });

    it("keeps every field's counts when the full product is over the budget", () => {
      // 3,600 option combinations: 2 x 4 x 4 count combinations don't fit, so each field is varied on its own.
      const model = perField(
        testModel({
          a: integer(1, 60),
          b: integer(1, 60),
          image: upload(1),
          reference_videos: videos,
          reference_audio: audio,
        }),
      );
      const samples = billingSamples(model);
      expect(samples.length).toBeLessThanOrEqual(MAX_BILLING_SAMPLES);
      for (const field of ["image", "reference_videos", "reference_audio"]) {
        const seen = new Set(samples.map((s) => s[`n_${field}`]));
        expect(
          seen.has(0) && seen.has(1) && seen.has(field === "image" ? 1 : 3),
        ).toBe(true);
      }
    });
  });
});
