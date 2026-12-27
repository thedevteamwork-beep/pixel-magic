import {
  VertexError,
  vertexOperationResult,
  vertexStatus,
  type VertexClient,
  type VertexImage,
} from "../../clients/vertex.js";
import { imageUrls } from "../falModel.js";
import { modelBase, type ModelBaseConfig } from "../modelBase.js";
import {
  OutputInvalidError,
  type ModelDefinition,
  type PredictionInput,
} from "../types.js";

/** What Vertex is asked for: everything in a video request except the model and where the output goes. */
export type VertexVideoParams = Omit<
  Parameters<VertexClient["generateVideo"]>[0],
  "model" | "outputGcsUri"
>;

export type VertexVideoConfig = ModelBaseConfig & {
  /** The Vertex model, e.g. "veo-3.1-fast-generate-001". */
  modelId: string;
  /**
   * The Vertex parameters for this model, from the job's validated input.
   * Defaults to `veoRequest`; a model that differs writes its own, so
   * its conditions stay in its own file.
   */
  request?: (
    input: PredictionInput,
  ) => VertexVideoParams | Promise<VertexVideoParams>;
};

export async function imageFromUrl(
  url: unknown,
): Promise<VertexImage | undefined> {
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

/** A reference clip read the same way as an image, base64 inline (Pixelbin's readImageAsBase64 does the same for videos). */
export async function videoFromUrl(
  url: unknown,
): Promise<VertexImage | undefined> {
  if (typeof url !== "string") return undefined;
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok)
    throw new VertexError(
      `Could not read an input video: HTTP ${response.status}`,
      response.status >= 500,
      response.status,
    );
  const type = response.headers.get("content-type")?.split(";")[0];
  return {
    mimeType: type?.startsWith("video/") ? type : "video/mp4",
    data: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}

/**
 * The common Veo request. A parameter the model's schema has no field for is
 * left out, since Vertex rejects one the model does not take (Veo 2 has no
 * resolution or audio).
 */
export async function veoRequest(
  input: PredictionInput,
): Promise<VertexVideoParams> {
  const [image, lastFrame, ...loaded] = await Promise.all([
    imageFromUrl(input.image),
    imageFromUrl(input.end_image),
    ...imageUrls(input.reference_images).map(imageFromUrl),
  ]);
  const references = loaded.filter((i) => i !== undefined);
  return {
    prompt: String(input.prompt),
    image,
    lastFrame,
    ...(references.length > 0 ? { referenceImages: references } : {}),
    aspectRatio: String(input.aspect_ratio),
    resolution:
      input.resolution === undefined ? undefined : String(input.resolution),
    durationSeconds: Number(input.duration),
    generateAudio: input.audio === undefined ? undefined : Boolean(input.audio),
  };
}

const REFERENCE_PREFIX = "vertex:veo:";
const FAL_ROUTE_KEY = "_falModelId";

function falModelId(base: string, input: PredictionInput): string {
  if (imageUrls(input.reference_images).length > 0)
    return `${base}/reference-to-video`;
  if (typeof input.end_image === "string")
    return `${base}/first-last-frame-to-video`;
  if (typeof input.image === "string") return `${base}/image-to-video`;
  return base;
}

function storedFalModelId(output: unknown): string | undefined {
  const id = (output as Record<string, unknown> | null)?.[FAL_ROUTE_KEY];
  return typeof id === "string" ? id : undefined;
}

function falBaseForVertexModel(modelId: string): string | undefined {
  if (modelId.startsWith("veo-3.1-fast-")) return "fal-ai/veo3.1/fast";
  if (modelId.startsWith("veo-3.1-")) return "fal-ai/veo3.1";
  if (modelId.startsWith("veo-3.0-fast-")) return "fal-ai/veo3/fast";
  if (modelId.startsWith("veo-2.0-")) return "fal-ai/veo2";
  return undefined;
}

function falVideoPayload(
  input: PredictionInput,
  base: string,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    prompt: String(input.prompt),
    duration:
      base === "fal-ai/veo2"
        ? String(input.duration)
        : `${String(input.duration)}s`,
    aspect_ratio: String(input.aspect_ratio),
  };
  if (!base.endsWith("/veo2")) {
    payload.resolution = String(input.resolution);
    payload.generate_audio = Boolean(input.audio);
  }
  if (imageUrls(input.reference_images).length > 0) {
    payload.image_urls = imageUrls(input.reference_images);
  } else if (typeof input.end_image === "string") {
    payload.first_frame_url = String(input.image);
    payload.last_frame_url = input.end_image;
  } else if (typeof input.image === "string") {
    payload.image_url = input.image;
  }
  return payload;
}

/**
 * A video model that runs on Vertex unless Veo fal routing is enabled.
 * Vertex has no callback, so Vertex jobs are read by polling their operation.
 */
export function defineVertexVideoModel(
  config: VertexVideoConfig,
): ModelDefinition {
  const { schema, modelId } = config;
  const request = config.request ?? veoRequest;
  const falBase = falBaseForVertexModel(modelId);

  const operationName = (requestId: string): string => {
    if (!requestId.startsWith(REFERENCE_PREFIX))
      throw new VertexError("Invalid Vertex operation reference", false);
    return requestId.slice(REFERENCE_PREFIX.length);
  };

  return {
    ...modelBase(config, 60),
    async requestPrediction({
      fal,
      vertex,
      input,
      webhook,
      useFalForVertexModels,
    }) {
      if (useFalForVertexModels && falBase) {
        const route = falModelId(falBase, input);
        const submitted = await fal.submit(
          route,
          falVideoPayload(input, falBase),
          webhook,
        );
        return {
          requestId: submitted.requestId,
          output: { [FAL_ROUTE_KEY]: falBase },
        };
      }
      if (!vertex)
        throw new VertexError(
          "Vertex is not configured: set GCP_PROJECT_ID and VERTEX_OUTPUT_BUCKET",
          false,
        );
      const operation = await vertex.generateVideo({
        ...(await request(input)),
        model: modelId,
        outputGcsUri: vertex.outputUri(),
      });
      if (!operation.name)
        throw new VertexError("Vertex returned no operation name", false);
      return { requestId: `${REFERENCE_PREFIX}${operation.name}` };
    },
    async checkPredictionStatus({ fal, vertex, requestId, output }) {
      const falRoute = storedFalModelId(output);
      if (falRoute) return fal.status(falRoute, requestId);
      const name = operationName(requestId);
      if (!vertex) throw new VertexError("Vertex is not configured", false);
      return vertexStatus(await vertex.getVideoOperation(modelId, name));
    },
    async getPredictionResult({ fal, vertex, requestId, output }) {
      const falRoute = storedFalModelId(output);
      if (falRoute) return fal.result(falRoute, requestId);
      const name = operationName(requestId);
      if (!vertex) throw new VertexError("Vertex is not configured", false);
      const result = vertexOperationResult(
        await vertex.getVideoOperation(modelId, name),
      );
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
    async cancelPrediction({ fal, requestId, output }) {
      const falRoute = storedFalModelId(output);
      if (falRoute) await fal.cancel(falRoute, requestId);
    },
    parseOutput(data) {
      const falVideo = (
        data as { video?: { url?: unknown; content_type?: unknown } } | null
      )?.video;
      if (typeof falVideo?.url === "string") {
        return {
          outputs: [
            {
              url: falVideo.url,
              mimeType:
                typeof falVideo.content_type === "string"
                  ? falVideo.content_type
                  : "video/mp4",
            },
          ],
          blockedCount: 0,
        };
      }
      const bytes = (data as { bytes?: unknown } | null)?.bytes;
      if (!Buffer.isBuffer(bytes))
        throw new OutputInvalidError(`${schema.info.name} output invalid`);
      return {
        outputs: [{ bytes, mimeType: "video/mp4" }],
        blockedCount: 0,
      };
    },
  };
}
