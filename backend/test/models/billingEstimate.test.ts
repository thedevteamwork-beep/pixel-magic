import { describe, expect, it } from "vitest";
import {
  getOperation,
  listModels,
  publicModel,
} from "../../src/models/registry.js";
import { validateModelSchema } from "../../src/models/metaSchema.js";

// `billing.estimate` tells the browser what to measure and send with POST /v1/credits/estimate.
// A model priced by a measure must ask for it, and a model that asks for one must be priced by it.
describe("billing.estimate matches how each model is priced", () => {
  it("a model priced by input megapixels asks for them, and only then", () => {
    for (const model of listModels()) {
      const asks = (model.schema.billing.estimate ?? []).includes(
        "inputMegapixels",
      );
      expect(asks, model.key).toBe(model.pricedByInputMegapixels);
    }
  });

  it("a model priced by its reference videos' length asks for it, and only then", () => {
    for (const model of listModels()) {
      const asks = (model.schema.billing.estimate ?? []).includes(
        "referenceVideoSeconds",
      );
      expect(asks, model.key).toBe(model.pricedByReferenceVideoLength);
    }
  });

  it("the models that ask are the ones we priced on input", () => {
    const asking = listModels()
      .filter((m) => (m.schema.billing.estimate ?? []).length > 0)
      .map((m) => m.key)
      .sort();
    expect(asking).toEqual(
      [
        "flux2Pro_generate",
        "geminiOmniFlash_generate",
        "kling4_generate",
        "seedance25Flash_generate",
        "seedance25_generate",
        "seedance26_generate",
        "seedance2Fast_generate",
        "seedance2_generate",
      ].sort(),
    );
  });
});

describe("billingEstimate in GET /v1/models", () => {
  const publish = (plugin: string) =>
    publicModel(getOperation(plugin, "generate")!, { min: 1, max: 1 });

  it("is published for a model that asks", () => {
    expect(publish("flux2Pro").billingEstimate).toEqual(["inputMegapixels"]);
    expect(publish("kling4").billingEstimate).toEqual([
      "referenceVideoSeconds",
    ]);
  });

  it("is an empty list for a model that does not", () => {
    expect(publish("nanoBanana2").billingEstimate).toEqual([]);
  });
});

describe("billing.estimate in the schema checks", () => {
  const schema = getOperation("flux2Pro", "generate")!.schema;
  const withEstimate = (estimate: unknown) =>
    ({ ...schema, billing: { ...schema.billing, estimate } }) as unknown;

  it("accepts the known measures", () => {
    expect(() =>
      validateModelSchema("x", withEstimate(["inputMegapixels"])),
    ).not.toThrow();
  });

  it("rejects an unknown measure", () => {
    expect(() => validateModelSchema("x", withEstimate(["pixels"]))).toThrow();
  });

  it("rejects a repeated measure", () => {
    expect(() =>
      validateModelSchema(
        "x",
        withEstimate(["inputMegapixels", "inputMegapixels"]),
      ),
    ).toThrow();
  });
});
