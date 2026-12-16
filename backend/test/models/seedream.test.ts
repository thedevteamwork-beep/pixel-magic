import { describe, expect, it } from "vitest";
import { BytePlusError } from "../../src/clients/byteplus.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { priceTier } from "../../src/credits/tieredCredits.js";
import type { ModelDefinition } from "../../src/models/types.js";
import { seedream45Generate } from "../../src/models/plugins/seedream45/generate/index.js";
import { seedream5Generate } from "../../src/models/plugins/seedream5/generate/index.js";
import { seedream55Generate } from "../../src/models/plugins/seedream55/generate/index.js";
import { seedream5ProGenerate } from "../../src/models/plugins/seedream5Pro/generate/index.js";
import { FakeBytePlus } from "../fakes/byteplus.js";
import { FakeFal } from "../fakes/fal.js";

const SIGNED = ["https://signed/a.png", "https://signed/b.png"];

/** Runs a job with the model's default options plus `extra`; returns what BytePlus was sent and what came back. */
async function run(
  model: ModelDefinition,
  extra: Record<string, unknown> = {},
) {
  const byteplus = new FakeBytePlus();
  const { images, ...options } = extra;
  const result = await model.requestPrediction({
    fal: new FakeFal(),
    byteplus,
    input: {
      prompt: "a cat",
      ...model.options.parse(options),
      ...(images ? { images } : {}),
    },
    webhook: "https://api.test/webhooks/fal?jobId=x",
    bytePlusWebhook: "https://api.test/webhooks/byteplus?jobId=x&token=t",
  });
  return { byteplus, result };
}

const bodies = (byteplus: FakeBytePlus) =>
  byteplus.calls.map((c) => {
    expect(c.method).toBe("generateImages");
    return c.args[0];
  });

describe.each([
  [seedream45Generate, "seedream-4-5-251128"],
  [seedream5Generate, "seedream-5-0-lite-260128"],
] as const)("%#: Seedream 4.5 and 5.0 Lite", (model, id) => {
  it("sends the model, a 2K size for auto, and one image per request", async () => {
    const { byteplus, result } = await run(model);
    expect(bodies(byteplus)).toEqual([
      {
        model: id,
        prompt: "a cat",
        size: "2K",
        response_format: "url",
        sequential_image_generation: "disabled",
        watermark: false,
      },
    ]);
    expect(result.output).toEqual({
      images: [{ url: "https://cdn.test/img_1.jpg", mimeType: "image/jpeg" }],
    });
  });

  it("passes references as image and sizes a fixed ratio by its long side", async () => {
    const { byteplus } = await run(model, {
      images: SIGNED,
      aspect_ratio: "16:9",
      output_resolution: "4K",
    });
    expect(bodies(byteplus)).toEqual([
      expect.objectContaining({ image: SIGNED, size: "4096x2304" }),
    ]);
  });

  it("takes the 4K size for 21:9 at 2K", async () => {
    const { byteplus } = await run(model, { aspect_ratio: "21:9" });
    expect(bodies(byteplus)).toEqual([
      expect.objectContaining({ size: "4096x1755" }),
    ]);
  });

  it("makes one request per image asked for", async () => {
    const { byteplus, result } = await run(model, { num_images: 2 });
    expect(byteplus.calls).toHaveLength(2);
    expect(result.output).toEqual({
      images: [
        { url: "https://cdn.test/img_1.jpg", mimeType: "image/jpeg" },
        { url: "https://cdn.test/img_2.jpg", mimeType: "image/jpeg" },
      ],
    });
  });

  it("charges one image's price for each image", () => {
    expect(model.priceMultiplier({ num_images: 3 })).toBe(3);
  });
});

describe("Seedream 5.0 Pro", () => {
  const model = seedream5ProGenerate;

  it("sends no sequential option and uses the resolution as the size for auto", async () => {
    const { byteplus } = await run(model, { output_resolution: "2K" });
    expect(bodies(byteplus)).toEqual([
      {
        model: "dola-seedream-5-0-pro-260628",
        prompt: "a cat",
        size: "2K",
        response_format: "url",
        watermark: false,
      },
    ]);
  });

  it("keeps a 1.5K auto size inside its budget with a square", async () => {
    const { byteplus } = await run(model, { output_resolution: "1.5K" });
    expect(bodies(byteplus)).toEqual([
      expect.objectContaining({ size: "1536x1536" }),
    ]);
  });

  it("edits with references, sizing a fixed ratio by its pixel budget", async () => {
    const { byteplus } = await run(model, {
      images: SIGNED,
      aspect_ratio: "16:9",
      output_resolution: "1K",
    });
    expect(bodies(byteplus)).toEqual([
      expect.objectContaining({ image: SIGNED, size: "1366x768" }),
    ]);
  });

  it("bills on output_resolution", () => {
    const facts = model.billingInputs({
      options: model.options.parse({ output_resolution: "1K" }),
      uploadCount: 0,
    });
    expect(facts).toEqual({
      num_images: 1,
      aspect_ratio: "auto",
      output_resolution: "1K",
      image: false,
      input_images: 0,
    });
    expect(
      priceTier(DEFAULT_TIERED_CREDIT_MAPPING[model.key]!, facts).tier,
    ).toBe("1K");
  });
});

describe("Seedream 5.5", () => {
  const model = seedream55Generate;

  it("sends background and output_format and returns PNG by default", async () => {
    const { byteplus, result } = await run(model);
    expect(bodies(byteplus)).toEqual([
      {
        model: "dola-seedream-5-5-261028",
        prompt: "a cat",
        size: "2K",
        background: "auto",
        output_format: "png",
        response_format: "url",
        watermark: false,
      },
    ]);
    expect(result.output).toEqual({
      images: [{ url: "https://cdn.test/img_1.jpg", mimeType: "image/png" }],
    });
  });

  it("returns JPEG when asked for jpeg", async () => {
    const { result } = await run(model, { output_format: "jpeg" });
    expect(result.output).toEqual({
      images: [{ url: "https://cdn.test/img_1.jpg", mimeType: "image/jpeg" }],
    });
  });

  it("grows the long side of a wide ratio to reach the minimum size", async () => {
    const { byteplus } = await run(model, {
      aspect_ratio: "21:9",
      output_resolution: "1K",
    });
    expect(bodies(byteplus)).toEqual([
      expect.objectContaining({ size: "1467x629" }),
    ]);
  });

  it("refuses a transparent background that is not PNG, without calling BytePlus", async () => {
    const byteplus = new FakeBytePlus();
    const attempt = model.requestPrediction({
      fal: new FakeFal(),
      byteplus,
      input: {
        prompt: "a cat",
        ...model.options.parse({
          background: "transparent",
          output_format: "jpeg",
        }),
      },
      webhook: "https://api.test/webhooks/fal?jobId=x",
      bytePlusWebhook: "https://api.test/webhooks/byteplus?jobId=x&token=t",
    });
    await expect(attempt).rejects.toMatchObject({
      retryable: false,
      message: "Transparent backgrounds require PNG output",
    });
    await expect(attempt).rejects.toBeInstanceOf(BytePlusError);
    expect(byteplus.calls).toHaveLength(0);
  });
});

describe("a Seedream request that partly fails", () => {
  it("fails the job without a retry when some images were already made", async () => {
    const byteplus = new FakeBytePlus();
    byteplus.failNext("generateImages", new BytePlusError("boom", true), 1);
    const attempt = seedream45Generate.requestPrediction({
      fal: new FakeFal(),
      byteplus,
      input: {
        prompt: "a cat",
        ...seedream45Generate.options.parse({ num_images: 2 }),
      },
      webhook: "w",
      bytePlusWebhook: "b",
    });
    await expect(attempt).rejects.toMatchObject({ retryable: false });
  });

  it("keeps a retryable error when no image was made", async () => {
    const byteplus = new FakeBytePlus();
    byteplus.failNext("generateImages", new BytePlusError("rate", true), 2);
    const attempt = seedream45Generate.requestPrediction({
      fal: new FakeFal(),
      byteplus,
      input: {
        prompt: "a cat",
        ...seedream45Generate.options.parse({ num_images: 2 }),
      },
      webhook: "w",
      bytePlusWebhook: "b",
    });
    await expect(attempt).rejects.toMatchObject({ retryable: true });
  });
});

describe("reading a Seedream answer back", () => {
  it("is complete as soon as the answer is stored, and has nothing to cancel", async () => {
    const model = seedream45Generate;
    const ref = {
      fal: new FakeFal(),
      byteplus: new FakeBytePlus(),
      requestId: "r",
      hasImage: false,
    };
    const output = {
      images: [{ url: "https://cdn.test/a.jpg", mimeType: "image/jpeg" }],
    };
    expect(await model.checkPredictionStatus({ ...ref, output })).toBe(
      "COMPLETED",
    );
    expect(await model.getPredictionResult({ ...ref, output })).toEqual({
      ok: true,
      data: output,
    });
    await model.cancelPrediction({ ...ref, output });
    expect(model.parseOutput(output).outputs).toEqual(output.images);
    expect(ref.byteplus.calls).toHaveLength(0);
  });
});
