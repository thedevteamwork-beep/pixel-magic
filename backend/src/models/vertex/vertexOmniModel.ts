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

// Google Cloud's Gemini price page: input is $1.50 per 1M tokens, a reference video is up to 5,792
// tokens per second, an image 1,120 tokens. One credit is $0.034.
const CREDIT_USD = 0.034;
const INPUT_USD_PER_TOKEN = 1.5 / 1_000_000;
/** Credits for one second of reference video: 5,792 x $1.50 per 1M / $0.034 = 0.2555. */
export const CLIP_CREDITS_PER_SECOND =
  (5792 * INPUT_USD_PER_TOKEN) / CREDIT_USD;
/** Credits for one reference image, rounded up to a clean rate: 1,120 x $1.50 per 1M / $0.034 = 0.0494. */
export const IMAGE_CREDITS = 0.05;

/**
 * The credits one output second costs at each resolution, as set in the `geminiOmniFlash_generate`
 * mapping. Output tokens differ by resolution (1,931 to 17,376 per second) but a clip's input
 * tokens do not, so a clip second is folded into `duration` at CLIP_CREDITS_PER_SECOND / this rate.
 * A test checks these stay equal to the mapping.
 */
export const OUTPUT_CREDITS_PER_SECOND: Record<string, number> = {
  "360p": 1,
  "720p": 3,
  "1080p": 4,
  "4k": 6,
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
    // Google bills input tokens at one flat price: a reference video second is up to 5,792 tokens
    // ($0.0087, 0.2555 credits whatever the output resolution), so `duration` carries the output
    // seconds plus the clip's seconds x inputSecondWeight(resolution). A reference image is 1,120
    // tokens ($0.0017), charged per image by the mapping's `input_images` meter (IMAGE_CREDITS).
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
