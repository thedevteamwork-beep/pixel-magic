import type { Config } from "../config.js";
import {
  createVertexClient,
  VertexError,
  type VertexClient,
  type VertexTextPart,
} from "./vertex.js";

export type GeminiPart = VertexTextPart;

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

/** Writes text with Gemini on Vertex. */
export function createGeminiClient(
  vertex: Pick<VertexClient, "generateText">,
  model: string,
): GeminiClient {
  return {
    async generateText(parts) {
      try {
        return await vertex.generateText({ model, parts });
      } catch (err) {
        if (err instanceof VertexError) {
          throw new GeminiError(err.message, err.status);
        }
        throw err;
      }
    },
  };
}

/** Null without a GCP project, so the app can start and the marketing studio reports itself unavailable. */
export function createGeminiClientFromConfig(
  config: Pick<
    Config,
    | "GCP_PROJECT_ID"
    | "GCP_REGION"
    | "VERTEX_OUTPUT_BUCKET"
    | "MARKETING_PROMPT_MODEL"
  >,
  vertex?: VertexClient,
): GeminiClient | null {
  if (!config.GCP_PROJECT_ID) return null;
  return createGeminiClient(
    vertex ?? createVertexClient(config),
    config.MARKETING_PROMPT_MODEL,
  );
}
