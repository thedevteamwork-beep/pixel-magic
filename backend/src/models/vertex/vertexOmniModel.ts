import { defineFalModel, imageUrls } from "../falModel.js";
import {
  VertexError,
  vertexInteractionResult,
  vertexInteractionStatus,
  type VertexOmniReference,
} from "../../clients/vertex.js";
import { imageFromUrl, videoFromUrl } from "./vertexVideoModel.js";
import type { ModelDefinition } from "../types.js";
import type { ModelSchema } from "../types.js";

// fal Gemini Omni Flash 1.2: output is billed per second by resolution. Input is $1.50 per 1M
// tokens. fal does not publish fixed input-token counts for reference media, so the existing Google
// planning estimate (5,792 tokens per video second and 1,120 per image) is used for input credits.
// One credit is $0.034.
/** Estimated reference-video input credits/second from 5,792 tokens at fal's $1.50/M, rounded to 0.05. */
export const CLIP_CREDITS_PER_SECOND = 0.25;
/** Estimated reference-image input credits from 1,120 tokens at fal's $1.50/M, rounded to 0.05. */
export const IMAGE_CREDITS = 0.05;

/**
 * fal output price divided by $0.034 per credit and rounded to the nearest 0.05 at each resolution.
 * Reference-video input cost is added separately by folding its estimated input credits into duration.
 */
export const OUTPUT_CREDITS_PER_SECOND: Record<string, number> = {
  "360p": 0.8,
  "720p": 2.4,
  "1080p": 3.6,
  "4k": 7.25,
};

/** What one second of reference video weighs, in output seconds at this resolution. */
export function inputSecondWeight(resolution: string): number {
  const rate =
    OUTPUT_CREDITS_PER_SECOND[resolution] ?? OUTPUT_CREDITS_PER_SECOND["720p"];
  return CLIP_CREDITS_PER_SECOND / rate;
}

export function defineVertexOmniModel(config: {
  plugin: string;
  schema: ModelSchema;
  modelId: string;
}): ModelDefinition {
  const falApp = "google/gemini-omni-flash";
  const base = defineFalModel({
    plugin: config.plugin,
    operation: "generate",
    schema: config.schema,
    endpoint: falApp,
    app: falApp,
    payload: (input) => ({
      prompt: input.prompt,
      aspect_ratio: input.aspect_ratio,
      resolution: input.resolution,
      duration: Number(input.duration),
    }),
    output: "video",
    // fal bills output video by resolution and input media at $1.50 per million tokens. We estimate
    // input video as 5,792 tokens per reference second and input images as 1,120 tokens each (Google
    // planning assumptions; fal does not publish fixed media token counts). Each rate is rounded to
    // 0.05 credits. `duration` carries base output seconds plus estimated input-video seconds
    // weighted into credits. Input images are counted separately by the mapping's `input_images` meter.
    pricedByReferenceVideoLength: true,
    billing: ({ options, uploads, referenceVideoSeconds }) => {
      const video = (uploads.reference_videos ?? 0) > 0;
      const resolution = String(options.resolution);
      return {
        ...options,
        audio: true,
        video,
        output_resolution: resolution,
        duration:
          Number(options.duration) +
          (video
            ? inputSecondWeight(resolution) * (referenceVideoSeconds ?? 0)
            : 0),
      };
    },
  });

  return {
    ...base,
    async requestPrediction({ fal, vertex, input, webhook }) {
      const imageRefs = imageUrls(input.reference_images);
      const videoRefs = imageUrls(input.reference_videos);
      const hasMedia = imageRefs.length > 0 || videoRefs.length > 0;
      // Fal's Omni endpoint takes no reference media, so a job with media can only run on Vertex.
      if (!vertex && hasMedia)
        throw new VertexError(
          "Reference images and videos need Vertex AI, which is not set up",
          false,
        );
      if (!vertex) {
        if (String(input.resolution) !== "720p" || Number(input.duration) > 10)
          throw new VertexError(
            "This Gemini Omni setting requires Vertex AI; Fal supports only 720p up to 10 seconds",
            false,
          );
        const submitted = await fal.submit(
          falApp,
          {
            prompt: input.prompt,
            aspect_ratio: input.aspect_ratio,
            resolution: input.resolution,
            duration: Number(input.duration),
          },
          webhook,
        );
        return { requestId: submitted.requestId };
      }
      // Images first, then the clip, each read inline (base64) as Pixelbin sends them.
      const references: VertexOmniReference[] = [];
      for (const url of imageRefs) {
        const image = await imageFromUrl(url);
        if (image) references.push({ type: "image", ...image });
      }
      for (const url of videoRefs) {
        const clip = await videoFromUrl(url);
        if (clip) references.push({ type: "video", ...clip });
      }
      try {
        const interaction = await vertex.generateOmniVideo({
          model: config.modelId,
          prompt: String(input.prompt),
          aspectRatio: String(input.aspect_ratio),
          resolution: String(input.resolution),
          duration: `${String(input.duration)}s`,
          ...(references.length > 0 ? { references } : {}),
          outputGcsUri: vertex.outputUri(),
        });
        if (!interaction.id)
          throw new VertexError(
            "Gemini Omni returned no interaction id",
            false,
          );
        return { requestId: `vertex:omni:${interaction.id}` };
      } catch (err) {
        // Explicit quota rejection means Vertex did not start the interaction.
        if (!(err instanceof VertexError) || err.status !== 429) throw err;
        // With reference media there is no fal path: fail the job (the error is not retried).
        if (hasMedia)
          throw new VertexError(
            "Gemini Omni is at capacity right now. Try again in a few minutes.",
            false,
            429,
          );
        // Fal's Omni endpoint currently exposes 720p clips up to 10 seconds.
        if (String(input.resolution) !== "720p" || Number(input.duration) > 10)
          throw err;
        const submitted = await fal.submit(
          falApp,
          {
            prompt: input.prompt,
            aspect_ratio: input.aspect_ratio,
            duration: Number(input.duration),
          },
          webhook,
        );
        // Keep Fal request ids unmodified so signed webhooks can link to the job.
        return { requestId: submitted.requestId };
      }
    },
    async checkPredictionStatus({ fal, vertex, requestId }) {
      if (!requestId.startsWith("vertex:"))
        return fal.status(falApp, requestId);
      if (!vertex || !requestId.startsWith("vertex:omni:"))
        throw new VertexError(
          "Invalid Gemini Omni interaction reference",
          false,
        );
      return vertexInteractionStatus(
        await vertex.getInteraction(requestId.slice("vertex:omni:".length)),
      );
    },
    async getPredictionResult({ fal, vertex, requestId }) {
      if (!requestId.startsWith("vertex:"))
        return fal.result(falApp, requestId);
      if (!vertex || !requestId.startsWith("vertex:omni:"))
        return {
          ok: false,
          message: "Invalid Gemini Omni interaction reference",
        };
      const result = vertexInteractionResult(
        await vertex.getInteraction(requestId.slice("vertex:omni:".length)),
      );
      if (!result.ok) return result;
      const uri = (result.data as { gcsUri?: unknown }).gcsUri;
      if (typeof uri !== "string")
        return { ok: false, message: "Gemini Omni returned no video URI" };
      return {
        ok: true,
        data: {
          bytes: await vertex.downloadGcsUri(uri),
          mimeType: "video/mp4",
        },
      };
    },
    async cancelPrediction({ fal, requestId }) {
      if (!requestId.startsWith("vertex:")) await fal.cancel(falApp, requestId);
    },
    parseOutput(data) {
      const result = data as { bytes?: unknown } | null;
      if (result && Buffer.isBuffer(result.bytes))
        return {
          outputs: [{ bytes: result.bytes, mimeType: "video/mp4" }],
          blockedCount: 0,
        };
      return base.parseOutput(data);
    },
  };
}
