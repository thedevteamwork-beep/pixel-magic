import { describe, expect, it, vi } from "vitest";
import {
  BILLING_403_ATTEMPTS,
  createVertexClient,
} from "../../src/clients/vertex.js";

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

describe("vertex generateText on the billing 403", () => {
  const billing403 = () =>
    new Response(
      JSON.stringify({
        error: {
          code: 403,
          message:
            "Access requires an eligible paid billing account in a supported region, subject to our terms and policies.",
          status: "PERMISSION_DENIED",
        },
      }),
      { status: 403 },
    );
  const answer = () =>
    new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: "the prompt" }] } }],
      }),
      { status: 200 },
    );
  const ask = (
    fetchFn: unknown,
    sleep = vi.fn().mockResolvedValue(undefined),
  ) =>
    createVertexClient(
      config,
      fetchFn as typeof fetch,
      auth,
      sleep,
    ).generateText({
      model: "gemini-3-flash-preview",
      parts: [{ text: "hi" }],
    });

  it("asks again, waiting longer each time, until Vertex answers", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(billing403())
      .mockResolvedValueOnce(billing403())
      .mockResolvedValueOnce(answer());
    const sleep = vi.fn().mockResolvedValue(undefined);
    expect(await ask(fetchFn, sleep)).toBe("the prompt");
    expect(fetchFn).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((call) => call[0])).toEqual([1000, 2000]);
  });

  it("gives up with the 403 after the last attempt", async () => {
    const fetchFn = vi.fn().mockImplementation(async () => billing403());
    await expect(ask(fetchFn)).rejects.toMatchObject({
      status: 403,
      retryable: false,
    });
    expect(fetchFn).toHaveBeenCalledTimes(BILLING_403_ATTEMPTS);
  });

  it("does not ask again for any other error", async () => {
    const other403 = new Response(
      JSON.stringify({ error: { code: 403, message: "Permission denied" } }),
      { status: 403 },
    );
    const fetchFn = vi.fn().mockResolvedValue(other403);
    await expect(ask(fetchFn)).rejects.toMatchObject({ status: 403 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
