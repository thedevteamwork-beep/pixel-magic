import { randomUUID } from "node:crypto";
import type { FalResult, FalStatus } from "../../clients/fal.js";
import { VertexError, type VertexTextPart } from "../../clients/vertex.js";
import { readImage } from "./vertexImageModel.js";
import { z } from "zod";
import { inputValidator, uploadRules } from "../schemaGenerator.js";
import {
  OutputInvalidError,
  type ModelDefinition,
  type ModelSchema,
  type PredictionInput,
} from "../types.js";

/** Frames a second Gemini samples from a template's preview video. */
export const TEMPLATE_VIDEO_FPS = 2;

/** What a text model asks Gemini for, worked out from a job's input. */
export type TextRequest = {
  /** The instructions, which come first. */
  instruction: string;
  /** Photos in order, each introduced by its label (`@Image1`). */
  media: { label: string; url: string }[];
  /** A public link Gemini downloads itself (a template's preview video). */
  videoUrl?: string;
  /** The longest text the user can take, in characters. */
  limit: number;
  /** Asks for a shorter version of `generated`. */
  shorten(generated: string): string;
};

type Config = {
  plugin: string;
  operation: string;
  schema: ModelSchema;
  modelId: string;
  request(input: PredictionInput): TextRequest;
  checkInput?: ModelDefinition["checkInput"];
};

/** A reply as plain text: `{ enhanced_prompt }` or `{ text }` when it is JSON like that. */
function replyText(reply: string): string {
  try {
    const json: unknown = JSON.parse(reply);
    if (json && typeof json === "object") {
      const { enhanced_prompt, text } = json as Record<string, unknown>;
      if (typeof enhanced_prompt === "string") return enhanced_prompt.trim();
      if (typeof text === "string") return text.trim();
    }
  } catch {
    // Not JSON: the reply is the prompt.
  }
  return reply.trim();
}

function outputText(output: unknown): string | undefined {
  const text = (output as { text?: unknown } | null)?.text;
  return typeof text === "string" && text !== "" ? text : undefined;
}

/** Writes text with Gemini on Vertex: a job's answer, with no files. */
export function defineVertexTextModel(config: Config): ModelDefinition {
  return {
    plugin: config.plugin,
    operation: config.operation,
    key: config.schema.info.name,
    kind: config.schema.info.kind,
    displayName: config.schema.info.displayName,
    schema: config.schema,
    input: inputValidator(config.schema),
    checkInput: config.checkInput,
    uploads: uploadRules(config.schema),
    // The price is flat, so no field is an option.
    options: z.object({}),
    billingInputs: () => ({}),
    pricedByImageSize: false,
    pricedByVideoLength: false,
    pricedByReferenceVideoLength: false,
    pricedByInputMegapixels: false,
    priceMultiplier: () => 1,
    async requestPrediction({ vertex, input }) {
      if (!vertex) {
        throw new VertexError("Vertex is not configured for text", false);
      }
      const request = config.request(input);
      const images = await Promise.all(
        request.media.map((item) => readImage(item.url)),
      );
      const parts: VertexTextPart[] = [{ text: request.instruction }];
      request.media.forEach((item, i) => {
        parts.push(
          { text: `${item.label}: use this media as visual reference.` },
          { inlineData: images[i] },
        );
      });
      if (request.videoUrl) {
        parts.push(
          { text: "Reference video 1: use this media as visual reference." },
          {
            fileData: { mimeType: "video/mp4", fileUri: request.videoUrl },
            // Short ads cut quickly; Gemini's default 1 frame a second misses shots.
            videoMetadata: { fps: TEMPLATE_VIDEO_FPS },
          },
        );
      }

      // One text-only shortening call when the answer is over the limit.
      const first = replyText(
        await vertex.generateText({ model: config.modelId, parts }),
      );
      if (first === "") throw new VertexError("Gemini wrote nothing", false);
      if (first.length <= request.limit) {
        return {
          requestId: `vertex:text:${randomUUID()}`,
          output: { text: first },
        };
      }
      const second = replyText(
        await vertex.generateText({
          model: config.modelId,
          parts: [{ text: request.shorten(first) }],
        }),
      );
      if (second === "" || second.length > request.limit) {
        throw new VertexError("Gemini's text is over the limit", false);
      }
      return {
        requestId: `vertex:text:${randomUUID()}`,
        output: { text: second },
      };
    },
    async checkPredictionStatus({ requestId, output }): Promise<FalStatus> {
      if (!requestId.startsWith("vertex:text:")) {
        throw new VertexError("Invalid Vertex text request id", false);
      }
      return outputText(output) ? "COMPLETED" : "IN_PROGRESS";
    },
    async getPredictionResult({ requestId, output }): Promise<FalResult> {
      if (!requestId.startsWith("vertex:text:")) {
        return { ok: false, message: "Invalid Vertex text request id" };
      }
      const text = outputText(output);
      if (!text) return { ok: false, message: "Gemini wrote nothing" };
      return { ok: true, data: { text } };
    },
    // The answer is already made when the job is submitted: nothing to cancel.
    async cancelPrediction() {},
    parseOutput(data) {
      const text = outputText(data);
      if (!text) throw new OutputInvalidError("Result had no text");
      return {
        outputs: [{ bytes: Buffer.from(text, "utf8"), mimeType: "text/plain" }],
        blockedCount: 0,
      };
    },
    timeoutMinutes: 10,
  };
}
