import { describe, expect, it } from "vitest";
import { createGeminiClient, GeminiError } from "../../src/clients/gemini.js";

function stubFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchFn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { fetchFn, calls };
}

const okBody = { candidates: [{ content: { parts: [{ text: "hi" }] } }] };

describe("createGeminiClient", () => {
  it("returns null without a key", () =>
    expect(createGeminiClient({ MARKETING_PROMPT_MODEL: "m" })).toBeNull());

  it("posts to generateContent with the key header", async () => {
    const { fetchFn, calls } = stubFetch(200, okBody);
    const client = createGeminiClient(
      { GEMINI_API_KEY: "secret-key", MARKETING_PROMPT_MODEL: "m" },
      fetchFn,
    );
    const parts = [
      { text: "write" },
      { inlineData: { mimeType: "image/png", data: "AAAA" } },
    ];
    await client?.generateText(parts);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/m:generateContent",
    );
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("secret-key");
    const body = JSON.parse(String(calls[0]?.init.body)) as {
      contents: Array<{ parts: unknown[] }>;
      generationConfig: {
        thinkingConfig: { thinkingLevel: string };
        responseModalities: string[];
      };
      safetySettings: Array<{ category: string; threshold: string }>;
    };
    expect(body.contents[0]?.parts).toEqual(parts);
    expect(body.generationConfig.thinkingConfig.thinkingLevel).toBe("medium");
    expect(body.generationConfig.responseModalities).toEqual(["TEXT"]);
    expect(body.safetySettings.map((s) => s.category).sort()).toEqual([
      "HARM_CATEGORY_DANGEROUS_CONTENT",
      "HARM_CATEGORY_HARASSMENT",
      "HARM_CATEGORY_HATE_SPEECH",
      "HARM_CATEGORY_SEXUALLY_EXPLICIT",
    ]);
    expect(body.safetySettings.every((s) => s.threshold === "OFF")).toBe(true);
  });

  it("returns the first text part", async () => {
    const { fetchFn } = stubFetch(200, okBody);
    const client = createGeminiClient(
      { GEMINI_API_KEY: "k", MARKETING_PROMPT_MODEL: "m" },
      fetchFn,
    );
    await expect(client?.generateText([{ text: "x" }])).resolves.toBe("hi");
  });

  it("throws GeminiError on a non-200 or no text", async () => {
    const config = { GEMINI_API_KEY: "k", MARKETING_PROMPT_MODEL: "m" };
    const bad = createGeminiClient(config, stubFetch(500, {}).fetchFn);
    await expect(bad?.generateText([{ text: "x" }])).rejects.toBeInstanceOf(
      GeminiError,
    );
    const empty = createGeminiClient(
      config,
      stubFetch(200, { candidates: [] }).fetchFn,
    );
    await expect(empty?.generateText([{ text: "x" }])).rejects.toBeInstanceOf(
      GeminiError,
    );
  });
});
