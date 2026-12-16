import { defineFalModel, imageUrls } from "./falModel.js";
import {
  VertexError,
  vertexInteractionResult,
  vertexInteractionStatus,
  type VertexOmniReference,
} from "../clients/vertex.js";
import { imageFromUrl, videoFromUrl } from "./vertexVideoModel.js";
import type { ModelDefinition } from "./types.js";
import type { ModelSchema } from "./types.js";

/** What one second of reference video costs, in output seconds: $1.50 / $12 per 1M tokens at the same 5,792 tokens per second. */
export const INPUT_SECOND_WEIGHT = 0.125;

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
    // Google bills a reference video as input tokens: 5,792 tokens per video second at $1.50 per 1M
    // tokens = $0.008688 per second, against $12 per 1M for the 5,792 tokens per second of output
    // video = $0.069504 per second. An input second therefore costs 1/8 of an output second, so
    // `duration` carries the output seconds plus INPUT_SECOND_WEIGHT x the clip's seconds.
    // Images (1,120 tokens, about $0.0017 each) are not metered: ten of them are under one output second.
    pricedByReferenceVideoLength: true,
    billing: ({ options, uploads, referenceVideoSeconds }) => {
      const video = (uploads.reference_videos ?? 0) > 0;
      return {
        ...options,
        audio: true,
        video,
        output_resolution: String(options.resolution),
        duration:
          Number(options.duration) +
          (video ? INPUT_SECOND_WEIGHT * (referenceVideoSeconds ?? 0) : 0),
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
