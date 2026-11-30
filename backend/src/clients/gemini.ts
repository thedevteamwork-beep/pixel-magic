import type { Config } from "../config.js";

export const GEMINI_TIMEOUT_MS = 120_000;

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models";

const SAFETY_CATEGORIES = [
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_HARASSMENT",
];

export type GeminiPart =
  | { text: string }
  | {
      inlineData: { mimeType: string; data: string };
      /** For a video: how many frames a second Gemini samples (its default is 1). */
      videoMetadata?: { fps: number };
    };

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "GeminiError";
  }
}

export interface GeminiClient {
  generateText(parts: GeminiPart[]): Promise<string>;
}

type GenerateResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
};

/** Null without a key, so the app can start and the marketing studio reports itself unavailable. */
export function createGeminiClient(
  config: Pick<Config, "GEMINI_API_KEY" | "MARKETING_PROMPT_MODEL">,
  fetchFn: typeof fetch = fetch,
): GeminiClient | null {
  const apiKey = config.GEMINI_API_KEY;
  if (!apiKey) return null;
  const url = `${BASE_URL}/${config.MARKETING_PROMPT_MODEL}:generateContent`;
  return {
    async generateText(parts) {
      let res: Response;
      try {
        res = await fetchFn(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseModalities: ["TEXT"],
              thinkingConfig: { thinkingLevel: "medium" },
            },
            safetySettings: SAFETY_CATEGORIES.map((category) => ({
              category,
              threshold: "OFF",
            })),
          }),
          signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        });
      } catch {
        throw new GeminiError("Gemini request failed");
      }
      if (res.status !== 200) {
        throw new GeminiError(`Gemini returned ${res.status}`, res.status);
      }
      let data: GenerateResponse;
      try {
        data = (await res.json()) as GenerateResponse;
      } catch {
        throw new GeminiError("Gemini returned an unreadable response");
      }
      const text = data.candidates?.[0]?.content?.parts?.find(
        (p) => typeof p.text === "string" && p.text !== "",
      )?.text;
      if (text === undefined) throw new GeminiError("Gemini returned no text");
      return text;
    },
  };
}
