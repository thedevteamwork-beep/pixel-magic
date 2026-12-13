import { defineFalModel, type FalModelConfig } from "./falModel.js";
import type { FalStatus } from "../clients/fal.js";
import {
  VertexError,
  vertexOperationResult,
  vertexStatus,
  type VertexImage,
} from "../clients/vertex.js";
import type { ModelDefinition, PredictionInput } from "./types.js";

type Config = Omit<
  FalModelConfig,
  "endpoint" | "app" | "payload" | "output"
> & {
  modelId: string;
  falEndpoint: string | ((input: PredictionInput) => string);
  falApp: string;
};

async function imageFromUrl(url: unknown): Promise<VertexImage | undefined> {
  if (typeof url !== "string") return undefined;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok)
    throw new VertexError(
      `Could not read an input image: HTTP ${response.status}`,
      response.status >= 500,
      response.status,
    );
  const mimeType =
    response.headers.get("content-type")?.split(";")[0] ?? "image/png";
  return {
    mimeType,
    data: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}

function falEndpoint(config: Config, input: PredictionInput): string {
  return typeof config.falEndpoint === "string"
    ? config.falEndpoint
    : config.falEndpoint(input);
}

/** Vertex first; only explicit quota responses fall back to the Fal queue. */
export function defineVertexVeoModel(config: Config): ModelDefinition {
  const base = defineFalModel({
    ...config,
    endpoint: config.falEndpoint,
    app: config.falApp,
    payload: (input) => ({
      prompt: input.prompt,
      duration: `${String(input.duration)}s`,
      aspect_ratio: input.aspect_ratio,
      resolution: input.resolution,
      generate_audio: input.audio,
      ...(typeof input.image === "string" && typeof input.end_image === "string"
        ? { first_frame_url: input.image, last_frame_url: input.end_image }
        : typeof input.image === "string"
          ? { image_url: input.image }
          : {}),
    }),
    output: "video",
  });

  return {
    ...base,
    async requestPrediction({ fal, vertex, input, webhook }) {
      const submitFal = () =>
        fal.submit(
          falEndpoint(config, input),
          {
            prompt: input.prompt,
            duration: `${String(input.duration)}s`,
            aspect_ratio: input.aspect_ratio,
            resolution: input.resolution,
            generate_audio: input.audio,
            ...(typeof input.image === "string" &&
            typeof input.end_image === "string"
              ? {
                  first_frame_url: input.image,
                  last_frame_url: input.end_image,
                }
              : typeof input.image === "string"
                ? { image_url: input.image }
                : {}),
          },
          webhook,
        );
      if (!vertex) return { requestId: (await submitFal()).requestId };
      const [image, lastFrame] = await Promise.all([
        imageFromUrl(input.image),
        imageFromUrl(input.end_image),
      ]);
      try {
        const operation = await vertex.generateVideo({
          model: config.modelId,
          prompt: String(input.prompt),
          image,
          lastFrame,
          aspectRatio: String(input.aspect_ratio),
          resolution: String(input.resolution),
          durationSeconds: Number(input.duration),
          generateAudio: Boolean(input.audio),
          outputGcsUri: vertex.outputUri(),
        });
        if (!operation.name)
          throw new VertexError("Vertex returned no operation name", false);
        return { requestId: `vertex:veo:${operation.name}` };
      } catch (err) {
        // The Vertex request did not start on an explicit quota rejection, so Fal is safe to try.
        if (!(err instanceof VertexError) || err.status !== 429) throw err;
        const result = await submitFal();
        // Keep Fal request ids unmodified so signed webhooks can link to the job.
        return { requestId: result.requestId };
      }
    },
    async checkPredictionStatus({ fal, vertex, requestId }) {
      if (!requestId.startsWith("vertex:"))
        return fal.status(config.falApp, requestId);
      const operationName = requestId.slice("vertex:veo:".length);
      if (!vertex || !requestId.startsWith("vertex:veo:"))
        throw new VertexError("Invalid Vertex operation reference", false);
      return vertexStatus(
        await vertex.getVideoOperation(config.modelId, operationName),
      );
    },
    async getPredictionResult({ fal, vertex, requestId }) {
      if (!requestId.startsWith("vertex:"))
        return fal.result(config.falApp, requestId);
      if (!vertex || !requestId.startsWith("vertex:veo:"))
        return { ok: false, message: "Invalid Vertex operation reference" };
      const operation = await vertex.getVideoOperation(
        config.modelId,
        requestId.slice("vertex:veo:".length),
      );
      const result = vertexOperationResult(operation);
      if (!result.ok) return result;
      const uri = (result.data as { gcsUri?: unknown }).gcsUri;
      if (typeof uri !== "string")
        return { ok: false, message: "Vertex returned no video URI" };
      return {
        ok: true,
        data: {
          bytes: await vertex.downloadGcsUri(uri),
          mimeType: "video/mp4",
        },
      };
    },
    async cancelPrediction({ fal, requestId }) {
      if (!requestId.startsWith("vertex:"))
        await fal.cancel(config.falApp, requestId);
      // Vertex video operations do not expose cancellation.
    },
    parseOutput(data) {
      const vertexData = data as { bytes?: unknown; mimeType?: unknown } | null;
      if (vertexData && Buffer.isBuffer(vertexData.bytes)) {
        return {
          outputs: [{ bytes: vertexData.bytes, mimeType: "video/mp4" }],
          blockedCount: 0,
        };
      }
      return base.parseOutput(data);
    },
  };
}

export type VertexVeoStatus = FalStatus;
