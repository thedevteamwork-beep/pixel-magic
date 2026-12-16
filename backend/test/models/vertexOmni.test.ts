import { afterEach, describe, expect, it, vi } from "vitest";
import { VertexError, type VertexClient } from "../../src/clients/vertex.js";
import { getOperation } from "../../src/models/registry.js";
import { FakeFal } from "../fakes/fal.js";
import { bytePlusStubs } from "../helpers/prediction.js";

const omni = getOperation("geminiOmniFlash", "generate")!;

const base = {
  prompt: "a cat",
  aspect_ratio: "16:9",
  resolution: "720p",
  duration: "5",
};

/** A Vertex client that records the Omni request and answers with an interaction id. */
function fakeVertex(
  generateOmniVideo: VertexClient["generateOmniVideo"] = vi
    .fn()
    .mockResolvedValue({ id: "i1" }),
) {
  return {
    outputUri: () => "gs://bucket/pixel-magic/abc/",
    generateOmniVideo,
    getInteraction: vi.fn(),
    downloadGcsUri: vi.fn(),
  } as unknown as VertexClient;
}

/** `fetch` answers with the URL's own text, as the type the URL asks for. */
function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const type = url.includes("clip") ? "video/mp4" : "image/png";
      return new Response(url, { headers: { "content-type": type } });
    }),
  );
}

const b64 = (url: string) => Buffer.from(url).toString("base64");

afterEach(() => vi.unstubAllGlobals());

describe("Gemini Omni on Vertex", () => {
  it("text only: no references, and a 429 still falls back to fal", async () => {
    const quota = new VertexError("quota", true, 429);
    const generateOmniVideo = vi.fn().mockRejectedValue(quota);
    const fal = new FakeFal();
    await omni.requestPrediction({
      fal,
      vertex: fakeVertex(generateOmniVideo),
      input: base,
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(generateOmniVideo.mock.calls[0]?.[0]).not.toHaveProperty(
      "references",
    );
    expect(fal.calls).toHaveLength(1);
  });

  it("sends reference images inline, in order", async () => {
    stubFetch();
    const generateOmniVideo = vi.fn().mockResolvedValue({ id: "i1" });
    await omni.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateOmniVideo),
      input: {
        ...base,
        reference_images: ["https://x/a.png", "https://x/b.png"],
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(generateOmniVideo.mock.calls[0]?.[0].references).toEqual([
      { type: "image", mimeType: "image/png", data: b64("https://x/a.png") },
      { type: "image", mimeType: "image/png", data: b64("https://x/b.png") },
    ]);
  });

  it("sends a reference video inline", async () => {
    stubFetch();
    const generateOmniVideo = vi.fn().mockResolvedValue({ id: "i1" });
    await omni.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateOmniVideo),
      input: { ...base, reference_videos: ["https://x/clip.mp4"] },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(generateOmniVideo.mock.calls[0]?.[0].references).toEqual([
      {
        type: "video",
        mimeType: "video/mp4",
        data: b64("https://x/clip.mp4"),
      },
    ]);
  });

  it("images come before the clip when both are sent", async () => {
    stubFetch();
    const generateOmniVideo = vi.fn().mockResolvedValue({ id: "i1" });
    await omni.requestPrediction({
      fal: new FakeFal(),
      vertex: fakeVertex(generateOmniVideo),
      input: {
        ...base,
        reference_videos: ["https://x/clip.mp4"],
        reference_images: ["https://x/a.png"],
      },
      webhook: "https://hook/fal",
      ...bytePlusStubs(),
    });
    expect(
      generateOmniVideo.mock.calls[0]?.[0].references.map(
        (r: { type: string }) => r.type,
      ),
    ).toEqual(["image", "video"]);
  });

  it("media without Vertex fails (not retryable) instead of running on fal", async () => {
    stubFetch();
    const fal = new FakeFal();
    await expect(
      omni.requestPrediction({
        fal,
        vertex: undefined,
        input: { ...base, reference_images: ["https://x/a.png"] },
        webhook: "https://hook/fal",
        ...bytePlusStubs(),
      }),
    ).rejects.toMatchObject({ retryable: false });
    expect(fal.calls).toEqual([]);
  });

  it("media and a Vertex 429 fail (not retryable) instead of falling back to fal", async () => {
    stubFetch();
    const fal = new FakeFal();
    const generateOmniVideo = vi
      .fn()
      .mockRejectedValue(new VertexError("quota", true, 429));
    await expect(
      omni.requestPrediction({
        fal,
        vertex: fakeVertex(generateOmniVideo),
        input: { ...base, reference_videos: ["https://x/clip.mp4"] },
        webhook: "https://hook/fal",
        ...bytePlusStubs(),
      }),
    ).rejects.toMatchObject({ retryable: false, status: 429 });
    expect(fal.calls).toEqual([]);
  });
});
