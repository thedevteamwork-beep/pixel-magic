import { describe, expect, it } from "vitest";
import {
  createGeminiClient,
  createGeminiClientFromConfig,
  GeminiError,
} from "../../src/clients/gemini.js";
import { createVertexClient } from "../../src/clients/vertex.js";

function stubFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetchFn, calls };
}

const auth = {
  getClient: async () => ({
    getRequestHeaders: async () => ({ authorization: "Bearer t" }),
  }),
} as never;
const config = { GCP_PROJECT_ID: "proj", GCP_REGION: "r" };
const okBody = { candidates: [{ content: { parts: [{ text: "hi" }] } }] };

function client(status: number, body: unknown) {
  const { fetchFn, calls } = stubFetch(status, body);
  const vertex = createVertexClient(config, fetchFn, auth);
  return { gemini: createGeminiClient(vertex, "m"), calls };
}

describe("createGeminiClientFromConfig", () => {
  it("returns null without a GCP project", () =>
    expect(
      createGeminiClientFromConfig({
        MARKETING_PROMPT_MODEL: "m",
      } as never),
    ).toBeNull());

  it("returns a client with a GCP project", () =>
    expect(
      createGeminiClientFromConfig({
        ...config,
        MARKETING_PROMPT_MODEL: "m",
      } as never),
    ).not.toBeNull());
});

describe("Gemini on Vertex", () => {
  it("posts to the Vertex generateContent endpoint", async () => {
    const { gemini, calls } = client(200, okBody);
    const parts = [
      { text: "write" },
      { inlineData: { mimeType: "image/png", data: "AAAA" } },
    ];
    await gemini.generateText(parts);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://aiplatform.googleapis.com/v1/projects/proj/locations/global/publishers/google/models/m:generateContent",
    );
    const body = JSON.parse(String(calls[0]?.init.body)) as {
      contents: Array<{ role: string; parts: unknown[] }>;
      generationConfig: {
        thinkingConfig: { thinkingLevel: string };
        responseModalities: string[];
      };
      safetySettings: Array<{ category: string; threshold: string }>;
    };
    expect(body.contents[0]?.role).toBe("user");
    expect(body.contents[0]?.parts).toEqual(parts);
    expect(body.generationConfig.thinkingConfig.thinkingLevel).toBe("medium");
    expect(body.generationConfig.responseModalities).toEqual(["TEXT"]);
    expect(body.safetySettings).toHaveLength(4);
    expect(body.safetySettings.every((s) => s.threshold === "OFF")).toBe(true);
  });

  it("returns the first text part", async () => {
    const { gemini } = client(200, okBody);
    await expect(gemini.generateText([{ text: "x" }])).resolves.toBe("hi");
  });

  it("throws GeminiError on an HTTP error or no text", async () => {
    await expect(
      client(500, {}).gemini.generateText([{ text: "x" }]),
    ).rejects.toMatchObject({ name: "GeminiError", status: 500 });
    await expect(
      client(200, { candidates: [] }).gemini.generateText([{ text: "x" }]),
    ).rejects.toBeInstanceOf(GeminiError);
  });

  it("passes other errors through", async () => {
    const boom = new Error("boom");
    const gemini = createGeminiClient(
      {
        generateText: async () => {
          throw boom;
        },
      },
      "m",
    );
    await expect(gemini.generateText([{ text: "x" }])).rejects.toBe(boom);
  });
});
