import { describe, expect, it } from "vitest";
import { seedance2Generate as seedance2 } from "../../src/models/plugins/seedance2/generate/index.js";
import { seedance25Generate as seedance25 } from "../../src/models/plugins/seedance25/generate/index.js";
import { seedance25FlashGenerate as seedance25Flash } from "../../src/models/plugins/seedance25Flash/generate/index.js";
import { seedance26Generate as seedance26 } from "../../src/models/plugins/seedance26/generate/index.js";
import { seedance2FastGenerate as seedance2Fast } from "../../src/models/plugins/seedance2Fast/generate/index.js";
import { seedanceFastGenerate as seedanceFast } from "../../src/models/plugins/seedanceFast/generate/index.js";
import { seedanceProGenerate as seedancePro } from "../../src/models/plugins/seedancePro/generate/index.js";
import type { ModelDefinition } from "../../src/models/types.js";
import { FakeBytePlus } from "../fakes/byteplus.js";
import { FakeFal } from "../fakes/fal.js";

const HOOK = "https://api.test/webhooks/byteplus?jobId=x&token=t";
const START = "https://x/start.png";
const END = "https://x/end.png";
const REFS = ["https://x/a.png", "https://x/b.png"];

const image = (url: string, role: string) => ({
  type: "image_url",
  image_url: { url },
  role,
});

/** The body a model sends to BytePlus, with the model's defaults under the given input. */
async function body(model: ModelDefinition, input: Record<string, unknown>) {
  const fal = new FakeFal();
  const byteplus = new FakeBytePlus();
  const result = await model.requestPrediction({
    fal,
    byteplus,
    input: { prompt: "a city", ...model.options.parse({}), ...input },
    webhook: "https://api.test/webhooks/fal?jobId=x",
    bytePlusWebhook: HOOK,
  });
  expect(fal.calls).toEqual([]);
  expect(byteplus.calls.map((c) => c.method)).toEqual(["createTask"]);
  expect(result).toEqual({ requestId: "task_1" });
  return byteplus.calls[0]!.args[0] as Record<string, unknown>;
}

describe("seedancePro", () => {
  it("text-to-video", async () => {
    expect(await body(seedancePro, {})).toEqual({
      model: "seedance-1-0-pro-250528",
      content: [{ type: "text", text: "a city" }],
      resolution: "1080p",
      ratio: "16:9",
      duration: 5,
      watermark: false,
      callback_url: HOOK,
    });
  });

  it("sends the start and end frames, and never sound", async () => {
    const sent = await body(seedancePro, { image: START, end_image: END });
    expect(sent.content).toEqual([
      { type: "text", text: "a city" },
      image(START, "first_frame"),
      image(END, "last_frame"),
    ]);
    expect(sent).not.toHaveProperty("generate_audio");
  });

  it("ignores an end frame without a start frame", async () => {
    expect((await body(seedancePro, { end_image: END })).content).toEqual([
      { type: "text", text: "a city" },
    ]);
  });
});

describe("seedanceFast", () => {
  it("sends the start frame only", async () => {
    expect(
      await body(seedanceFast, { image: START, end_image: END }),
    ).toMatchObject({
      model: "seedance-1-0-pro-fast-251015",
      content: [{ type: "text", text: "a city" }, image(START, "first_frame")],
      ratio: "16:9",
      duration: 5,
      watermark: false,
    });
  });
});

describe.each([
  ["seedance2", seedance2, "dreamina-seedance-2-0-260128", false],
  ["seedance2Fast", seedance2Fast, "dreamina-seedance-2-0-fast-260128", false],
] as const)("%s", (_name, model, id, defaultAudio) => {
  it("text-to-video keeps the requested shape", async () => {
    expect(await body(model, { aspect_ratio: "9:16" })).toEqual({
      model: id,
      content: [{ type: "text", text: "a city" }],
      resolution: "720p",
      ratio: "9:16",
      duration: 5,
      generate_audio: defaultAudio,
      watermark: false,
      callback_url: HOOK,
    });
  });

  it("image-to-video sends the frames and keeps the ratio", async () => {
    expect(
      await body(model, { image: START, end_image: END, audio: true }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(START, "first_frame"),
        image(END, "last_frame"),
      ],
      ratio: "16:9",
      generate_audio: true,
    });
  });

  it("reference-to-video sends every reference and no frames", async () => {
    expect(
      (await body(model, { reference_images: REFS, image: START })).content,
    ).toEqual([
      { type: "text", text: "a city" },
      image(REFS[0]!, "reference_image"),
      image(REFS[1]!, "reference_image"),
    ]);
  });
});

describe("seedance25", () => {
  it("text-to-video takes the requested shape", async () => {
    expect(await body(seedance25, { aspect_ratio: "9:16" })).toEqual({
      model: "dreamina-seedance-2-5-260628",
      content: [{ type: "text", text: "a city" }],
      resolution: "720p",
      ratio: "9:16",
      duration: 5,
      generate_audio: true,
      watermark: false,
      callback_url: HOOK,
    });
  });

  it("a start frame sets the shape, so the ratio is adaptive", async () => {
    expect(
      await body(seedance25, {
        aspect_ratio: "9:16",
        image: START,
        end_image: END,
      }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(START, "first_frame"),
        image(END, "last_frame"),
      ],
      ratio: "adaptive",
    });
  });

  it("references keep the requested shape", async () => {
    expect(await body(seedance25, { reference_images: REFS })).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(REFS[0]!, "reference_image"),
        image(REFS[1]!, "reference_image"),
      ],
      ratio: "16:9",
    });
  });
});

describe("seedance26", () => {
  it("text-to-video takes the requested shape", async () => {
    expect(await body(seedance26, { aspect_ratio: "9:16" })).toEqual({
      model: "dreamina-seedance-2-6-261215",
      content: [{ type: "text", text: "a city" }],
      resolution: "720p",
      ratio: "9:16",
      duration: 5,
      generate_audio: true,
      watermark: false,
      callback_url: HOOK,
    });
  });

  it.each(["720p", "1080p", "4k"])("sends %s as asked", async (resolution) => {
    expect(await body(seedance26, { resolution })).toMatchObject({
      resolution,
    });
  });

  it("a start frame sets the shape, so the ratio is adaptive", async () => {
    expect(
      await body(seedance26, {
        aspect_ratio: "9:16",
        image: START,
        end_image: END,
      }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(START, "first_frame"),
        image(END, "last_frame"),
      ],
      ratio: "adaptive",
    });
  });

  it("references keep the requested shape, and carry their videos and audio", async () => {
    expect(
      await body(seedance26, {
        reference_images: REFS,
        reference_videos: ["https://x/v.mp4"],
        reference_audio: ["https://x/a.mp3"],
      }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(REFS[0]!, "reference_image"),
        image(REFS[1]!, "reference_image"),
        {
          type: "video_url",
          video_url: { url: "https://x/v.mp4" },
          role: "reference_video",
        },
        {
          type: "audio_url",
          audio_url: { url: "https://x/a.mp3" },
          role: "reference_audio",
        },
      ],
      ratio: "16:9",
    });
  });

  it("offers 720p, 1080p and 4k, and 4 to 30 seconds", () => {
    const { resolution, duration } = seedance26.schema.input;
    expect(resolution).toMatchObject({
      enum: ["720p", "1080p", "4k"],
      default: "720p",
    });
    if (duration?.type !== "string" || !duration.enum) {
      throw new Error("duration should be a list of seconds");
    }
    const seconds = duration.enum;
    expect([seconds[0], seconds.at(-1), seconds.length]).toEqual([
      "4",
      "30",
      27,
    ]);
  });
});

describe("seedance25Flash", () => {
  it("text-to-video takes the requested shape", async () => {
    const sent = await body(seedance25Flash, { aspect_ratio: "1:1" });
    expect(sent).toMatchObject({
      model: "dreamina-seedance-2-5-flash-261115",
      ratio: "1:1",
      generate_audio: true,
    });
    expect(sent).not.toHaveProperty("omni_reference_task_type");
  });

  it("a start frame follows the media", async () => {
    expect(
      await body(seedance25Flash, { image: START, end_image: END }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(START, "first_frame"),
        image(END, "last_frame"),
      ],
      ratio: "adaptive",
    });
  });

  it("references follow the media and are pinned to reference-to-video", async () => {
    expect(
      await body(seedance25Flash, { reference_images: REFS }),
    ).toMatchObject({
      content: [
        { type: "text", text: "a city" },
        image(REFS[0]!, "reference_image"),
        image(REFS[1]!, "reference_image"),
      ],
      ratio: "adaptive",
      omni_reference_task_type: "reference",
    });
  });
});

describe("every Seedance model", () => {
  const models = [
    seedancePro,
    seedanceFast,
    seedance2,
    seedance2Fast,
    seedance25,
    seedance25Flash,
    seedance26,
  ];

  it("follows its task on BytePlus", async () => {
    for (const model of models) {
      const fal = new FakeFal();
      const byteplus = new FakeBytePlus();
      byteplus.results.set("task_1", { ok: true, data: {} });
      const ref = {
        fal,
        byteplus,
        requestId: "task_1",
        hasImage: false,
        output: null,
      };
      expect(await model.checkPredictionStatus(ref)).toBe("IN_PROGRESS");
      await model.getPredictionResult(ref);
      await model.cancelPrediction(ref);
      expect(byteplus.calls.map((c) => [c.method, c.args[0]])).toEqual([
        ["taskStatus", "task_1"],
        ["taskResult", "task_1"],
        ["cancelTask", "task_1"],
      ]);
      expect(fal.calls).toEqual([]);
    }
  });

  it("reads the video URL from a finished task", () => {
    for (const model of models) {
      expect(
        model.parseOutput({
          id: "task_1",
          status: "succeeded",
          content: { video_url: "https://ark.test/v.mp4" },
        }),
      ).toEqual({
        outputs: [{ url: "https://ark.test/v.mp4", mimeType: "video/mp4" }],
        blockedCount: 0,
      });
    }
  });

  it("rejects a task with no video", () => {
    for (const model of models) {
      expect(() => model.parseOutput({ status: "succeeded" })).toThrow(
        /output invalid/,
      );
    }
  });
});

describe("Seedance prices", () => {
  it("2.0 prices on resolution and seconds, never with an input video", () => {
    expect(
      seedance2.billingInputs({
        options: seedance2.options.parse({
          resolution: "1080p",
          duration: "12",
        }),
        uploadCount: 0,
      }),
    ).toEqual({
      resolution: "1080p",
      aspect_ratio: "16:9",
      audio: false,
      image: false,
      output_resolution: "1080p",
      video: false,
      duration: 12,
    });
  });

  it("2.5 prices on resolution and seconds, never with an input video", () => {
    expect(
      seedance25.billingInputs({
        options: seedance25.options.parse({
          resolution: "480p",
          duration: "30",
        }),
        uploadCount: 1,
      }),
    ).toEqual({
      resolution: "480p",
      aspect_ratio: "16:9",
      audio: true,
      image: true,
      output_resolution: "480p",
      video: false,
      duration: 30,
    });
  });
});
