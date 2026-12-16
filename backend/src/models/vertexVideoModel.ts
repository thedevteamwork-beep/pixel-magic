import {
  VertexError,
  vertexOperationResult,
  vertexStatus,
  type VertexClient,
  type VertexImage,
} from "../clients/vertex.js";
import { imageUrls } from "./falModel.js";
import { modelBase, type ModelBaseConfig } from "./modelBase.js";
import {
  OutputInvalidError,
  type ModelDefinition,
  type PredictionInput,
} from "./types.js";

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

/**
 * Veo 3.1 makes a video from reference images only at 8 seconds, and Google
 * does not say they can be combined with a start or end frame.
 */
export function checkVeoReferences(
  input: Record<string, unknown>,
): string | undefined {
  if (imageUrls(input.reference_images).length === 0) return undefined;
  if (String(input.duration) !== "8")
    return "Reference images need an 8 second video. Choose 8 seconds, or remove the reference images.";
  if (
    imageUrls(input.image).length > 0 ||
    imageUrls(input.end_image).length > 0
  )
    return "Reference images can't be used with a start or end frame. Remove one or the other.";
  return undefined;
}

const REFERENCE_PREFIX = "vertex:veo:";

/**
 * A video model that runs on Vertex. A rejected request fails the job; it is
 * never sent to another provider. Vertex has no callback, so a job is read by
 * polling its operation.
 */
export function defineVertexVideoModel(
  config: VertexVideoConfig,
): ModelDefinition {
  const { schema, modelId } = config;
  const request = config.request ?? veoRequest;

  const operationName = (requestId: string): string => {
    if (!requestId.startsWith(REFERENCE_PREFIX))
      throw new VertexError("Invalid Vertex operation reference", false);
    return requestId.slice(REFERENCE_PREFIX.length);
  };

  return {
    ...modelBase(config, 60),
    async requestPrediction({ vertex, input }) {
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
    async checkPredictionStatus({ vertex, requestId }) {
      const name = operationName(requestId);
      if (!vertex) throw new VertexError("Vertex is not configured", false);
      return vertexStatus(await vertex.getVideoOperation(modelId, name));
    },
    async getPredictionResult({ vertex, requestId }) {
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
    // Vertex video operations do not expose cancellation.
    async cancelPrediction() {},
    parseOutput(data) {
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
