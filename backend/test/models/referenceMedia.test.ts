import { describe, expect, it } from "vitest";
import { hailuo3Generate as hailuo3 } from "../../src/models/plugins/hailuo3/generate/index.js";
import { kling4Generate as kling4 } from "../../src/models/plugins/kling4/generate/index.js";
import { klingO3RefGenerate as klingO3Ref } from "../../src/models/plugins/klingO3Ref/generate/index.js";
import { seedance25Generate as seedance25 } from "../../src/models/plugins/seedance25/generate/index.js";
import { seedance25FlashGenerate as seedance25Flash } from "../../src/models/plugins/seedance25Flash/generate/index.js";
import { seedance2Generate as seedance2 } from "../../src/models/plugins/seedance2/generate/index.js";
import { seedance2FastGenerate as seedance2Fast } from "../../src/models/plugins/seedance2Fast/generate/index.js";
import { wan25Generate as wan25 } from "../../src/models/plugins/wan25/generate/index.js";
import { wan26Generate as wan26 } from "../../src/models/plugins/wan26/generate/index.js";
import { wan27Generate as wan27 } from "../../src/models/plugins/wan27/generate/index.js";
import { ruleProblem } from "../../src/models/schemaLogic.js";
import type { ModelDefinition } from "../../src/models/types.js";
import { FakeBytePlus } from "../fakes/byteplus.js";
import { FakeFal } from "../fakes/fal.js";

const HOOK = "https://api.test/webhooks/byteplus?jobId=x&token=t";
const IMG = ["https://x/a.png", "https://x/b.png"];
const VID = ["https://x/a.mp4", "https://x/b.mp4"];
const AUD = ["https://x/a.mp3"];

const media = (type: string, url: string, role: string) => ({
  type,
  [type]: { url },
  role,
});
const img = (url: string) => media("image_url", url, "reference_image");
const vid = (url: string) => media("video_url", url, "reference_video");
const aud = (url: string) => media("audio_url", url, "reference_audio");

async function bytePlusBody(
  model: ModelDefinition,
  input: Record<string, unknown>,
) {
  const byteplus = new FakeBytePlus();
  await model.requestPrediction({
    fal: new FakeFal(),
    byteplus,
    input: { prompt: "a city", ...model.options.parse({}), ...input },
    webhook: "https://api.test/webhooks/fal?jobId=x",
    bytePlusWebhook: HOOK,
  });
  return byteplus.calls[0]!.args[0] as Record<string, unknown>;
}

async function falRequest(
  model: ModelDefinition,
  input: Record<string, unknown>,
) {
  const fal = new FakeFal();
  await model.requestPrediction({
    fal,
    byteplus: new FakeBytePlus(),
    input: { prompt: "a city", ...model.options.parse({}), ...input },
    webhook: "https://hook",
    bytePlusWebhook: HOOK,
  });
  return {
    endpoint: fal.calls[0]!.args[0] as string,
    payload: fal.calls[0]!.args[1] as Record<string, unknown>,
  };
}

describe.each([
  ["seedance2", seedance2],
  ["seedance2Fast", seedance2Fast],
  ["seedance25", seedance25],
  ["seedance25Flash", seedance25Flash],
] as const)("%s reference videos and audio", (_name, model) => {
  const text = { type: "text", text: "a city" };

  it("sends nothing extra without references", async () => {
    expect((await bytePlusBody(model, {})).content).toEqual([text]);
  });

  it("video only: a video_url item with the reference_video role", async () => {
    const sent = await bytePlusBody(model, { reference_videos: VID });
    expect(sent.content).toEqual([text, vid(VID[0]!), vid(VID[1]!)]);
  });

  it("both with images: images, then videos, then audio", async () => {
    const sent = await bytePlusBody(model, {
      reference_images: IMG,
      reference_videos: [VID[0]],
      reference_audio: AUD,
      image: "https://x/start.png",
    });
    expect(sent.content).toEqual([
      text,
      img(IMG[0]!),
      img(IMG[1]!),
      vid(VID[0]!),
      aud(AUD[0]!),
    ]);
  });

  it("a video alone is a reference job, so a start frame is dropped", async () => {
    const sent = await bytePlusBody(model, {
      reference_videos: [VID[0]],
      image: "https://x/start.png",
    });
    expect(sent.content).toEqual([text, vid(VID[0]!)]);
  });
});

describe("reference audio needs a visual reference (Seedance 2, 2 Fast, 2.5)", () => {
  it.each([
    ["seedance2", seedance2],
    ["seedance2Fast", seedance2Fast],
    ["seedance25", seedance25],
  ] as const)("%s", (_name, model) => {
    const message = "Add a reference image or video to use reference audio.";
    const problem = (input: Record<string, unknown>) =>
      ruleProblem(model.schema, input);
    expect(problem({ reference_audio: AUD })).toBe(message);
    expect(
      problem({ reference_audio: AUD, reference_images: IMG }),
    ).toBeUndefined();
    expect(
      problem({ reference_audio: AUD, reference_videos: VID }),
    ).toBeUndefined();
    expect(problem({})).toBeUndefined();
  });

  it("Flash has no such rule: audio alone is a reference", async () => {
    expect(seedance25Flash.schema.rules).toBeUndefined();
    expect(ruleProblem(seedance25Flash.schema, { reference_audio: AUD })).toBe(
      undefined,
    );
    const sent = await bytePlusBody(seedance25Flash, {
      reference_audio: AUD,
      image: "https://x/start.png",
    });
    expect(sent.content).toEqual([
      { type: "text", text: "a city" },
      aud(AUD[0]!),
    ]);
    expect(sent.ratio).toBe("adaptive");
    expect(sent.omni_reference_task_type).toBe("reference");
  });

  it("Seedance 2.5 follows a reference video's shape", async () => {
    const sent = await bytePlusBody(seedance25, { reference_videos: [VID[0]] });
    expect(sent.ratio).toBe("16:9");
  });
});

describe("billing facts count each field", () => {
  const facts = (model: ModelDefinition, uploads: Record<string, number>) =>
    model.billingInputs({
      options: model.options.parse({}),
      uploadCount: Object.values(uploads).reduce((a, b) => a + b, 0),
      uploads,
    });

  it("a reference video sets `video`, and is not an image", () => {
    for (const model of [
      seedance2,
      seedance2Fast,
      seedance25,
      seedance25Flash,
      kling4,
    ]) {
      expect(facts(model, { reference_videos: 1 })).toMatchObject({
        video: true,
        image: false,
      });
      expect(facts(model, { reference_images: 2 })).toMatchObject({
        video: false,
        image: true,
      });
    }
  });
});

describe("hailuo3", () => {
  it("none: text-to-video", async () => {
    const { endpoint, payload } = await falRequest(hailuo3, {});
    expect(endpoint).toBe("minimax/h3/text-to-video");
    expect(payload).not.toHaveProperty("reference_video_urls");
  });

  it("video only", async () => {
    const { endpoint, payload } = await falRequest(hailuo3, {
      reference_videos: VID,
    });
    expect(endpoint).toBe("minimax/h3/reference-to-video");
    expect(payload.reference_video_urls).toEqual(VID);
    expect(payload).not.toHaveProperty("reference_audio_urls");
  });

  it("audio only", async () => {
    const { endpoint, payload } = await falRequest(hailuo3, {
      reference_audio: AUD,
    });
    expect(endpoint).toBe("minimax/h3/reference-to-video");
    expect(payload.reference_audio_urls).toEqual(AUD);
  });

  it("both with images", async () => {
    const { payload } = await falRequest(hailuo3, {
      reference_images: IMG,
      reference_videos: VID,
      reference_audio: AUD,
    });
    expect(payload).toMatchObject({
      reference_image_urls: IMG,
      reference_video_urls: VID,
      reference_audio_urls: AUD,
    });
  });
});

describe("wan audio", () => {
  it.each([
    ["wan25", wan25],
    ["wan26", wan26],
    ["wan27", wan27],
  ] as const)("%s sends reference_audio as audio_url", async (_name, model) => {
    const none = await falRequest(model, {});
    expect(none.payload).not.toHaveProperty("audio_url");
    const withAudio = await falRequest(model, {
      reference_audio: AUD[0],
      image: "https://x/start.png",
    });
    expect(withAudio.payload.audio_url).toBe(AUD[0]);
    expect(withAudio.endpoint).toMatch(/image-to-video$/);
  });
});

describe("wan26 reference videos", () => {
  it("uses reference-to-video with video_urls and no image or audio", async () => {
    const { endpoint, payload } = await falRequest(wan26, {
      reference_videos: VID,
      image: "https://x/start.png",
      reference_audio: AUD[0],
    });
    expect(endpoint).toBe("wan/v2.6/reference-to-video");
    expect(payload).toEqual({
      prompt: "a city",
      duration: "5",
      resolution: "1080p",
      aspect_ratio: "16:9",
      video_urls: VID,
    });
  });

  it("schema rules: 5 or 10 seconds, and no audio", () => {
    const problem = (input: Record<string, unknown>) =>
      ruleProblem(wan26.schema, input);
    expect(problem({ reference_videos: VID, duration: "15" })).toMatch(
      /5 or 10 second/,
    );
    expect(
      problem({
        reference_videos: VID,
        duration: "5",
        reference_audio: AUD,
      }),
    ).toMatch(/can't be used with reference videos/);
    expect(problem({ reference_videos: VID, duration: "10" })).toBeUndefined();
    expect(problem({ reference_audio: AUD, duration: "15" })).toBeUndefined();
  });

  it("hides reference audio once there are reference videos", () => {
    expect(wan26.schema.input.reference_audio!.visible).toEqual({
      "!==": [{ var: "category" }, "reference-to-video"],
    });
  });
});

describe("klingO3Ref", () => {
  const refs = { reference_images: IMG };

  it("none: no elements", async () => {
    const { payload } = await falRequest(klingO3Ref, refs);
    expect(payload).not.toHaveProperty("elements");
    expect(payload.image_urls).toEqual(IMG);
  });

  it("video: only the first video, as an element", async () => {
    const { payload } = await falRequest(klingO3Ref, {
      ...refs,
      reference_videos: VID,
    });
    expect(payload.elements).toEqual([{ video_url: VID[0] }]);
  });
});

describe("kling4 reference_videos", () => {
  it("renamed from `video`: it is no longer a Motion Control field", () => {
    const names = kling4.uploads.map((rule) => rule.field);
    expect(names).toContain("reference_videos");
    expect(names).not.toContain("video");
  });

  it("none: text-to-video", async () => {
    const { endpoint } = await falRequest(kling4, {});
    expect(endpoint).toBe("kling/v4/text-to-video");
  });

  it("video only: reference-to-video with video_urls", async () => {
    const { endpoint, payload } = await falRequest(kling4, {
      reference_videos: VID,
    });
    expect(endpoint).toBe("kling/v4/reference-to-video");
    expect(payload.video_urls).toEqual(VID);
    expect(payload).not.toHaveProperty("image_urls");
  });

  it("both images and videos", async () => {
    const { payload } = await falRequest(kling4, {
      reference_images: IMG,
      reference_videos: VID,
    });
    expect(payload).toMatchObject({ image_urls: IMG, video_urls: VID });
  });
});
