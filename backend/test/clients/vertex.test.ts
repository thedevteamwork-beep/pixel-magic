import { describe, expect, it, vi } from "vitest";
import { createVertexClient } from "../../src/clients/vertex.js";

const auth = {
  getClient: async () => ({ getRequestHeaders: async () => ({}) }),
} as never;
const config = {
  GCP_PROJECT_ID: "proj",
  GCP_REGION: "asia-northeast1",
  VERTEX_OUTPUT_BUCKET: "bucket",
};

function clientWith(fetchFn: typeof fetch) {
  return createVertexClient(config, fetchFn, auth);
}

function answering() {
  return vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify({ name: "operations/1" }), { status: 200 }),
    );
}

const sentBody = (fetchFn: ReturnType<typeof vi.fn>) =>
  JSON.parse(fetchFn.mock.calls[0]![1].body as string);

const base = {
  model: "veo-3.1-fast-generate-001",
  prompt: "a bag",
  aspectRatio: "16:9",
  durationSeconds: 8,
  outputGcsUri: "gs://bucket/out/",
};

describe("vertex generateVideo", () => {
  it("sends reference images as asset images", async () => {
    const fetchFn = answering();
    await clientWith(fetchFn as never).generateVideo({
      ...base,
      resolution: "720p",
      generateAudio: true,
      referenceImages: [
        { mimeType: "image/png", data: "AAA" },
        { mimeType: "image/jpeg", data: "BBB" },
      ],
    });
    expect(fetchFn.mock.calls[0]![0]).toContain(
      "/publishers/google/models/veo-3.1-fast-generate-001:predictLongRunning",
    );
    const { instances, parameters } = sentBody(fetchFn);
    expect(instances[0].referenceImages).toEqual([
      {
        image: { bytesBase64Encoded: "AAA", mimeType: "image/png" },
        referenceType: "asset",
      },
      {
        image: { bytesBase64Encoded: "BBB", mimeType: "image/jpeg" },
        referenceType: "asset",
      },
    ]);
    expect(instances[0].image).toBeUndefined();
    expect(parameters).toMatchObject({
      durationSeconds: 8,
      resolution: "720p",
      generateAudio: true,
      storageUri: "gs://bucket/out/",
    });
  });

  it("leaves out referenceImages when there are none", async () => {
    const fetchFn = answering();
    await clientWith(fetchFn as never).generateVideo({
      ...base,
      referenceImages: [],
    });
    expect(sentBody(fetchFn).instances[0]).toEqual({ prompt: "a bag" });
  });

  it("leaves out resolution and audio when the model has none (Veo 2)", async () => {
    const fetchFn = answering();
    await clientWith(fetchFn as never).generateVideo(base);
    const { parameters } = sentBody(fetchFn);
    expect(parameters).not.toHaveProperty("resolution");
    expect(parameters).not.toHaveProperty("generateAudio");
  });
});
