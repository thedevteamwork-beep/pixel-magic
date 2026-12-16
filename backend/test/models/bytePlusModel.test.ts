import { describe, expect, it } from "vitest";
import { BytePlusError } from "../../src/clients/byteplus.js";
import {
  defineBytePlusImageModel,
  defineBytePlusVideoModel,
} from "../../src/models/bytePlusModel.js";
import {
  OutputInvalidError,
  type ModelSchema,
} from "../../src/models/types.js";
import { FakeBytePlus } from "../fakes/byteplus.js";
import { FakeFal } from "../fakes/fal.js";

const imageSchema: ModelSchema = {
  info: {
    name: "demoImage_generate",
    displayName: "Demo image",
    kind: "image",
    category: ["text-to-image"],
    description: "A test model.",
  },
  input: {
    prompt: { type: "string", description: "Prompt", required: true },
    num_images: {
      type: "integer",
      description: "Count",
      minimum: 1,
      maximum: 4,
      default: 1,
    },
  },
  output: { description: "Images", mimeTypes: ["image/png"] },
  billing: { units: ["images"] },
};

const videoSchema: ModelSchema = {
  info: {
    name: "demoVideo_generate",
    displayName: "Demo video",
    kind: "video",
    category: ["text-to-video"],
    description: "A test model.",
  },
  input: {
    prompt: { type: "string", description: "Prompt", required: true },
    duration: {
      type: "string",
      description: "Seconds",
      enum: ["4", "5"],
      default: "5",
    },
  },
  output: { description: "Video", mimeTypes: ["video/mp4"] },
  billing: { units: ["duration"] },
};

const video = defineBytePlusVideoModel({
  plugin: "demoVideo",
  operation: "generate",
  schema: videoSchema,
  payload: (input) => ({
    model: "demo-model",
    content: [{ type: "text", text: input.prompt }],
    duration: Number(input.duration),
  }),
});

const image = defineBytePlusImageModel({
  plugin: "demoImage",
  operation: "generate",
  schema: imageSchema,
  payload: (input) => ({ model: "demo-image", prompt: input.prompt }),
  countField: "num_images",
  mimeType: () => "image/png",
});

const hooks = {
  fal: new FakeFal(),
  webhook: "https://hook/fal",
  bytePlusWebhook: "https://hook/byteplus?token=t",
};

describe("defineBytePlusVideoModel", () => {
  it("describes the model from its schema", () => {
    expect(video).toMatchObject({
      plugin: "demoVideo",
      operation: "generate",
      key: "demoVideo_generate",
      kind: "video",
      displayName: "Demo video",
      timeoutMinutes: 60,
      pricedByImageSize: false,
      pricedByVideoLength: false,
    });
    expect(video.priceMultiplier({})).toBe(1);
  });

  it("prices on the options plus whether there is an image upload", () => {
    // `image` follows the model's own image fields, and this model has none, so no upload makes it an image job.
    expect(
      video.billingInputs({ options: { duration: "5" }, uploadCount: 1 }),
    ).toEqual({ duration: "5", image: false });
  });

  it("creates a task from the payload and adds the callback URL", async () => {
    const byteplus = new FakeBytePlus();
    const result = await video.requestPrediction({
      ...hooks,
      byteplus,
      input: { prompt: "waves", duration: "4" },
    });
    expect(result).toEqual({ requestId: "task_1" });
    expect(byteplus.calls).toEqual([
      {
        method: "createTask",
        args: [
          {
            model: "demo-model",
            content: [{ type: "text", text: "waves" }],
            duration: 4,
            callback_url: "https://hook/byteplus?token=t",
          },
        ],
      },
    ]);
  });

  it("follows the task through status, result and cancel, never touching fal", async () => {
    const byteplus = new FakeBytePlus();
    const fal = new FakeFal();
    byteplus.statuses.set("task_1", "COMPLETED");
    byteplus.results.set("task_1", { ok: true, data: { status: "succeeded" } });
    const ref = {
      fal,
      byteplus,
      requestId: "task_1",
      hasImage: false,
      output: null,
    };
    expect(await video.checkPredictionStatus(ref)).toBe("COMPLETED");
    expect(await video.getPredictionResult(ref)).toEqual({
      ok: true,
      data: { status: "succeeded" },
    });
    await video.cancelPrediction(ref);
    expect(byteplus.calls.map((c) => c.method)).toEqual([
      "taskStatus",
      "taskResult",
      "cancelTask",
    ]);
    expect(fal.calls).toEqual([]);
  });

  it("reads the video URL from the finished task", () => {
    expect(
      video.parseOutput({
        status: "succeeded",
        content: { video_url: "https://v/1.mp4" },
      }),
    ).toEqual({
      outputs: [{ url: "https://v/1.mp4", mimeType: "video/mp4" }],
      blockedCount: 0,
    });
  });

  it.each([{}, { content: {} }, { content: { video_url: "nope" } }])(
    "rejects a task without a usable video URL (%j)",
    (data) => {
      expect(() => video.parseOutput(data)).toThrow(OutputInvalidError);
    },
  );
});

describe("defineBytePlusImageModel", () => {
  it("describes the model and prices once per requested image", () => {
    expect(image).toMatchObject({
      key: "demoImage_generate",
      kind: "image",
      timeoutMinutes: 10,
    });
    expect(image.priceMultiplier({ num_images: 3 })).toBe(3);
    expect(image.priceMultiplier({ num_images: 0 })).toBe(1);
    expect(image.priceMultiplier({})).toBe(1);
  });

  it("makes one request per image and returns their URLs as the answer", async () => {
    const byteplus = new FakeBytePlus();
    const result = await image.requestPrediction({
      ...hooks,
      byteplus,
      input: { prompt: "a cat", num_images: 3 },
    });
    expect(byteplus.calls.map((c) => c.method)).toEqual([
      "generateImages",
      "generateImages",
      "generateImages",
    ]);
    expect(byteplus.calls[0]?.args).toEqual([
      { model: "demo-image", prompt: "a cat" },
    ]);
    expect(result.requestId).toMatch(/^byteplus-image-/);
    expect(result.output).toEqual({
      images: [
        { url: "https://cdn.test/img_1.jpg", mimeType: "image/png" },
        { url: "https://cdn.test/img_2.jpg", mimeType: "image/png" },
        { url: "https://cdn.test/img_3.jpg", mimeType: "image/png" },
      ],
    });
  });

  it("asks once when the job asks for no count", async () => {
    const byteplus = new FakeBytePlus();
    await image.requestPrediction({
      ...hooks,
      byteplus,
      input: { prompt: "a cat" },
    });
    expect(byteplus.calls).toHaveLength(1);
  });

  it("rethrows the first error when every request failed, so a 429 is retried", async () => {
    const byteplus = new FakeBytePlus();
    const rateLimited = new BytePlusError("slow down", true, 429);
    byteplus.failNext("generateImages", rateLimited, 2);
    await expect(
      image.requestPrediction({
        ...hooks,
        byteplus,
        input: { prompt: "a cat", num_images: 2 },
      }),
    ).rejects.toBe(rateLimited);
  });

  it("fails without a retry when only some requests failed: the rest were billed", async () => {
    const byteplus = new FakeBytePlus();
    byteplus.failNext(
      "generateImages",
      new BytePlusError("slow down", true, 429),
      1,
    );
    let err: unknown;
    try {
      await image.requestPrediction({
        ...hooks,
        byteplus,
        input: { prompt: "a cat", num_images: 2 },
      });
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(BytePlusError);
    expect((err as BytePlusError).retryable).toBe(false);
    expect((err as BytePlusError).message).toContain("1 of 2 images failed");
  });

  it("has nothing to poll: it is done once the answer is stored", async () => {
    const byteplus = new FakeBytePlus();
    const answer = {
      images: [{ url: "https://i/1.png", mimeType: "image/png" }],
    };
    const ref = {
      fal: new FakeFal(),
      byteplus,
      requestId: "byteplus-image-1",
      hasImage: false,
    };
    expect(await image.checkPredictionStatus({ ...ref, output: null })).toBe(
      "IN_PROGRESS",
    );
    expect(await image.checkPredictionStatus({ ...ref, output: answer })).toBe(
      "COMPLETED",
    );
    expect(await image.getPredictionResult({ ...ref, output: answer })).toEqual(
      { ok: true, data: answer },
    );
    await image.cancelPrediction({ ...ref, output: answer });
    expect(byteplus.calls).toEqual([]);
  });

  it("parses the stored images", () => {
    const images = [
      { url: "https://i/1.png", mimeType: "image/png" },
      { url: "https://i/2.png", mimeType: "image/png" },
    ];
    expect(image.parseOutput({ images })).toEqual({
      outputs: images,
      blockedCount: 0,
    });
  });

  it.each([{}, { images: [{ url: "nope", mimeType: "image/png" }] }, null])(
    "rejects an answer that is not the stored shape (%j)",
    (data) => {
      expect(() => image.parseOutput(data)).toThrow(OutputInvalidError);
    },
  );
});
