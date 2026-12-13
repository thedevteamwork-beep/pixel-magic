import { defineFalModel } from "./falModel.js";
import {
  VertexError,
  vertexInteractionResult,
  vertexInteractionStatus,
} from "../clients/vertex.js";
import type { ModelDefinition } from "./types.js";
import type { ModelSchema } from "./types.js";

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
    billing: ({ options }) => ({
      ...options,
      audio: true,
      output_resolution: String(options.resolution),
      duration: Number(options.duration),
    }),
  });

  return {
    ...base,
    async requestPrediction({ fal, vertex, input, webhook }) {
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
      try {
        const interaction = await vertex.generateOmniVideo({
          model: config.modelId,
          prompt: String(input.prompt),
          aspectRatio: String(input.aspect_ratio),
          resolution: String(input.resolution),
          duration: `${String(input.duration)}s`,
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
