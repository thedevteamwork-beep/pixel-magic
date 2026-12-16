import { describe, expect, it } from "vitest";
import { createVertexClient } from "../../src/clients/vertex.js";
import { getOperation } from "../../src/models/registry.js";

const auth = {
  getClient: async () => ({
    getRequestHeaders: async () => ({ authorization: "Bearer t" }),
  }),
} as never;
const config = { GCP_PROJECT_ID: "proj", GCP_REGION: "r" };

/** Records the body of the one request the client makes. */
function recorder() {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body)) as Record<string, unknown>,
    });
    return new Response(JSON.stringify({ id: "i1" }), { status: 200 });
  }) as typeof fetch;
  return { calls, client: createVertexClient(config, fetchFn, auth) };
}

const request = {
  model: "gemini-omni-1.2-flash",
  prompt: "a cat",
  aspectRatio: "16:9",
  resolution: "720p",
  duration: "8s",
  outputGcsUri: "gs://bucket/pixel-magic/abc/",
};

describe("generateOmniVideo, as Google documents the Interactions API", () => {
  it("posts to the global interactions endpoint", async () => {
    const { calls, client } = recorder();
    await client.generateOmniVideo(request);
    expect(calls[0]?.url).toBe(
      "https://aiplatform.googleapis.com/v1beta1/projects/proj/locations/global/interactions",
    );
  });

  it("sends response_format as one object, not an array", async () => {
    const { calls, client } = recorder();
    await client.generateOmniVideo(request);
    expect(calls[0]?.body.response_format).toEqual({
      type: "video",
      delivery: "uri",
      gcs_uri: "gs://bucket/pixel-magic/abc/",
      aspect_ratio: "16:9",
      resolution: "720p",
      duration: "8s",
    });
  });

  it("text only: the text item alone and the text_to_video task", async () => {
    const { calls, client } = recorder();
    await client.generateOmniVideo(request);
    expect(calls[0]?.body.input).toEqual([{ type: "text", text: "a cat" }]);
    expect(calls[0]?.body.generation_config).toEqual({
      video_config: { task: "text_to_video" },
    });
  });

  it("with media: the media first, then the text, and the reference_to_video task", async () => {
    const { calls, client } = recorder();
    await client.generateOmniVideo({
      ...request,
      references: [
        { type: "image", mimeType: "image/png", data: "AAAA" },
        { type: "video", mimeType: "video/mp4", data: "BBBB" },
      ],
    });
    expect(calls[0]?.body.input).toEqual([
      { type: "image", data: "AAAA", mime_type: "image/png" },
      { type: "video", data: "BBBB", mime_type: "video/mp4" },
      { type: "text", text: "a cat" },
    ]);
    expect(calls[0]?.body.generation_config).toEqual({
      video_config: { task: "reference_to_video" },
    });
  });

  it("asks for a stored interaction in the background", async () => {
    const { calls, client } = recorder();
    await client.generateOmniVideo(request);
    expect(calls[0]?.body).toMatchObject({ background: true, store: true });
  });
});

describe("Gemini Omni reference limits, from Google's Vertex AI model page", () => {
  const omni = getOperation("geminiOmniFlash", "generate")!;

  it("takes up to 10 reference images of up to 20 MB each", () => {
    const images = omni.schema.input.reference_images as {
      maxItems: number;
      limits: { maxFileBytes: number };
    };
    expect(images.maxItems).toBe(10);
    expect(images.limits.maxFileBytes).toBe(20 * 1024 * 1024);
  });

  it("takes up to 3 reference videos of up to 15 seconds each", () => {
    const clips = omni.schema.input.reference_videos as {
      maxItems: number;
      limits: { maxSeconds: number };
    };
    expect(clips.maxItems).toBe(3);
    expect(clips.limits.maxSeconds).toBe(15);
  });

  it("has no schema rules: the Vertex page states no clip-count rule by duration", () =>
    expect(omni.schema.rules).toBeUndefined());
});
