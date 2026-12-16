import { afterEach, describe, expect, it, vi } from "vitest";
import {
  VertexError,
  vertexOperationResult,
  type VertexClient,
  type VertexVideoOperation,
} from "../../src/clients/vertex.js";
import { getOperation } from "../../src/models/registry.js";
import { ruleProblem } from "../../src/models/schemaLogic.js";
import { FakeFal } from "../fakes/fal.js";
import { bytePlusStubs } from "../helpers/prediction.js";

const veo2 = getOperation("veo2", "generate")!;
const veo3Fast = getOperation("veo3Fast", "generate")!;
const veo31Fast = getOperation("veo31Fast", "generate")!;

/** A Vertex client that records the video request and answers with a fixed operation. */
function fakeVertex(generateVideo: VertexClient["generateVideo"]) {
  return {
    outputUri: () => "gs://bucket/pixel-magic/abc/",
    generateVideo,
    getVideoOperation: vi.fn(),
    downloadGcsUri: vi.fn(),
  } as unknown as VertexClient;
}

function started(name = "projects/p/locations/l/operations/1") {
  return vi.fn().mockResolvedValue({ name } satisfies VertexVideoOperation);
}

afterEach(() => vi.unstubAllGlobals());

describe("Veo on Vertex", () => {
  it("veo2 sends no resolution or audio, which Veo 2 does not support", async () => {
    const generateVideo = started();
    const fal = new FakeFal();
    const result = await veo2.requestPrediction({
      fal,
      vertex: fakeVertex(generateVideo),
      input: { prompt: "a cat", aspect_ratio: "16:9", duration: "5" },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(result.requestId).toBe(
      "vertex:veo:projects/p/locations/l/operations/1",
    );
    expect(generateVideo).toHaveBeenCalledWith({
      model: "veo-2.0-generate-001",
      prompt: "a cat",
      image: undefined,
      lastFrame: undefined,
      aspectRatio: "16:9",
      resolution: undefined,
      durationSeconds: 5,
      generateAudio: undefined,
      outputGcsUri: "gs://bucket/pixel-magic/abc/",
    });
    expect(fal.calls).toEqual([]);
  });

  it("veo3Fast sends the resolution and audio", async () => {
    const generateVideo = started();
    await veo3Fast.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateVideo),
      input: {
        prompt: "a dog",
        aspect_ratio: "9:16",
        resolution: "1080p",
        duration: "8",
        audio: true,
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(generateVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "veo-3.0-fast-generate-001",
        aspectRatio: "9:16",
        resolution: "1080p",
        durationSeconds: 8,
        generateAudio: true,
      }),
    );
  });

  it("an input image goes to Vertex as base64 with its type", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(Buffer.from("png-bytes"), {
          headers: { "content-type": "image/png; charset=binary" },
        }),
      ),
    );
    const generateVideo = started();
    await veo2.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateVideo),
      input: {
        prompt: "a cat",
        image: "https://signed/in.png",
        aspect_ratio: "16:9",
        duration: "5",
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(generateVideo.mock.calls[0]![0].image).toEqual({
      mimeType: "image/png",
      data: Buffer.from("png-bytes").toString("base64"),
    });
  });

  it("an end frame goes to Vertex as the last frame", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        async (url: string) =>
          new Response(Buffer.from(url), {
            headers: { "content-type": "image/jpeg" },
          }),
      ),
    );
    const generateVideo = started();
    await veo31Fast.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateVideo),
      input: {
        prompt: "a wave",
        image: "https://signed/start.jpg",
        end_image: "https://signed/end.jpg",
        aspect_ratio: "16:9",
        resolution: "720p",
        duration: "4",
        audio: false,
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    const sent = generateVideo.mock.calls[0]![0];
    expect(sent.model).toBe("veo-3.1-fast-generate-001");
    expect(sent.image.data).toBe(
      Buffer.from("https://signed/start.jpg").toString("base64"),
    );
    expect(sent.lastFrame.data).toBe(
      Buffer.from("https://signed/end.jpg").toString("base64"),
    );
  });

  it("a Vertex error fails the request and nothing goes to fal", async () => {
    const fal = new FakeFal();
    await expect(
      veo2.requestPrediction({
        fal,
        vertex: fakeVertex(
          vi.fn().mockRejectedValue(new VertexError("quota", true, 429)),
        ),
        input: { prompt: "a cat", aspect_ratio: "16:9", duration: "5" },
        webhook: "https://hook/fal",
        ...bytePlusStubs(),
      }),
    ).rejects.toMatchObject({ message: "quota", retryable: true, status: 429 });
    expect(fal.calls).toEqual([]);
  });

  it("without Vertex configured the request is rejected, not sent to fal", async () => {
    const fal = new FakeFal();
    await expect(
      veo3Fast.requestPrediction({
        fal,
        input: {
          prompt: "a dog",
          aspect_ratio: "16:9",
          resolution: "720p",
          duration: "4",
          audio: false,
        },
        webhook: "https://hook/fal",
        ...bytePlusStubs(),
      }),
    ).rejects.toMatchObject({ retryable: false });
    expect(fal.calls).toEqual([]);
  });

  it("a request id that is not a Vertex operation is rejected", async () => {
    await expect(
      veo3Fast.checkPredictionStatus({
        fal: new FakeFal(),
        vertex: fakeVertex(started()),
        requestId: "req_from_fal",
        hasImage: false,
        ...bytePlusStubs(),
      }),
    ).rejects.toMatchObject({ retryable: false });
  });
});

describe("vertexOperationResult", () => {
  it("returns the video's GCS URI", () => {
    expect(
      vertexOperationResult({
        done: true,
        response: { videos: [{ gcsUri: "gs://bucket/v.mp4" }] },
      }),
    ).toEqual({ ok: true, data: { gcsUri: "gs://bucket/v.mp4" } });
  });

  it("fails with the reasons when Vertex's safety filter dropped the video", () => {
    expect(
      vertexOperationResult({
        done: true,
        response: {
          raiMediaFilteredCount: 1,
          raiMediaFilteredReasons: ["Celebrity likeness", "Violence"],
        },
      }),
    ).toEqual({
      ok: false,
      message: "Vertex filtered the video: Celebrity likeness, Violence",
    });
  });

  it("fails with Vertex's own error message", () => {
    expect(
      vertexOperationResult({ done: true, error: { message: "boom" } }),
    ).toEqual({ ok: false, message: "boom" });
  });

  it("fails when there is no video at all", () => {
    expect(vertexOperationResult({ done: true, response: {} })).toEqual({
      ok: false,
      message: "Vertex returned no video",
    });
  });
});

describe("Veo 3.1 reference images", () => {
  const base = { prompt: "a bag", duration: "8" };

  it("both Veo 3.1 models take up to 3 JPEG or PNG references", () => {
    for (const model of [veo31Fast, getOperation("veo31", "generate")!]) {
      expect(model.schema.input.reference_images).toMatchObject({
        type: "image",
        maxItems: 3,
        supportedContentTypes: ["image/jpeg", "image/png"],
      });
      expect(model.schema.rules).toHaveLength(2);
      expect(model.checkInput).toBeUndefined();
    }
    expect(veo3Fast.schema.input.reference_images).toBeUndefined();
  });

  // The rules are in the model schema; `ruleProblem` evaluates them as the job does.
  const problem = (input: Record<string, unknown>) =>
    ruleProblem(veo31Fast.schema, input);

  it("allows references at 8 seconds with no frames, and anything without references", () => {
    expect(problem({ ...base, reference_images: ["a", "b"] })).toBeUndefined();
    expect(problem({ ...base, duration: "4" })).toBeUndefined();
    expect(problem({ ...base, duration: "4", image: ["a"] })).toBeUndefined();
  });

  it("asks for 8 seconds when references are used", () => {
    expect(
      problem({ ...base, duration: "6", reference_images: ["a"] }),
    ).toMatch(/8 second/);
  });

  it("does not combine references with a start or end frame", () => {
    for (const frame of [{ image: ["s"] }, { end_image: ["e"] }]) {
      expect(problem({ ...base, reference_images: ["a"], ...frame })).toMatch(
        /start or end frame/,
      );
    }
  });

  it("sends each reference to Vertex as an asset image", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        async (url: string) =>
          new Response(Buffer.from(url), {
            headers: { "content-type": "image/png" },
          }),
      ),
    );
    const generateVideo = started();
    await veo31Fast.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateVideo),
      input: {
        ...base,
        reference_images: ["https://signed/1.png", "https://signed/2.png"],
        aspect_ratio: "16:9",
        resolution: "720p",
        audio: true,
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    const sent = generateVideo.mock.calls[0]![0];
    expect(sent.image).toBeUndefined();
    expect(sent.lastFrame).toBeUndefined();
    expect(sent.referenceImages.map((i: { data: string }) => i.data)).toEqual([
      Buffer.from("https://signed/1.png").toString("base64"),
      Buffer.from("https://signed/2.png").toString("base64"),
    ]);
  });
});
