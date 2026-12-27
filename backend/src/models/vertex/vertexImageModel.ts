import { randomUUID } from "node:crypto";
import type { FalResult, FalStatus } from "../../clients/fal.js";
import { VertexError, type VertexImage } from "../../clients/vertex.js";
import {
  inputValidator,
  optionsValidator,
  uploadRules,
} from "../schemaGenerator.js";
import {
  OutputInvalidError,
  type ModelDefinition,
  type ModelSchema,
  type PredictionInput,
} from "../types.js";

type Config = {
  plugin: string;
  operation: string;
  schema: ModelSchema;
  modelId: string;
  /** fal model to use when VERTEX_MODELS_USE_FAL is enabled. */
  falModelId?: string;
  maxVertexImages: number;
  persistOutput: boolean;
  aspectRatio: (input: PredictionInput) => string | undefined;
  imageSize: (input: PredictionInput) => string | undefined;
  pricePerImage?: { countField: string };
};

export async function readImage(url: string): Promise<VertexImage> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  } catch (err) {
    throw new VertexError(
      `Could not read a reference image: ${err instanceof Error ? err.message : String(err)}`,
      true,
    );
  }
  if (!response.ok)
    throw new VertexError(
      `Could not read a reference image: HTTP ${response.status}`,
      response.status >= 500,
      response.status,
    );
  return {
    mimeType:
      response.headers.get("content-type")?.split(";")[0] ?? "image/png",
    data: Buffer.from(await response.arrayBuffer()).toString("base64"),
  };
}

function outputImages(output: unknown): { gcsUri: string; mimeType: string }[] {
  const images = (output as { images?: unknown } | null)?.images;
  if (!Array.isArray(images)) return [];
  return images.filter(
    (image): image is { gcsUri: string; mimeType: string } =>
      !!image &&
      typeof image === "object" &&
      typeof (image as { gcsUri?: unknown }).gcsUri === "string" &&
      typeof (image as { mimeType?: unknown }).mimeType === "string",
  );
}

const FAL_ROUTE_KEY = "_falModelId";

function storedFalModelId(output: unknown): string | undefined {
  const id = (output as Record<string, unknown> | null)?.[FAL_ROUTE_KEY];
  return typeof id === "string" ? id : undefined;
}

function imageUrls(input: PredictionInput): string[] {
  return Array.isArray(input.images)
    ? input.images.filter((url): url is string => typeof url === "string")
    : typeof input.images === "string"
      ? [input.images]
      : [];
}

function falImagePayload(input: PredictionInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    prompt: String(input.prompt),
    num_images: Number(input.num_images) || 1,
    output_format: "png",
  };
  payload.aspect_ratio =
    input.aspect_ratio === undefined || input.aspect_ratio === "auto"
      ? "1:1"
      : String(input.aspect_ratio);
  if (input.output_resolution !== undefined)
    payload.resolution = String(input.output_resolution);
  const refs = imageUrls(input);
  if (refs.length > 0) payload.image_urls = refs;
  return payload;
}

/** Gemini image generation through Vertex. */
export function defineVertexImageModel(config: Config): ModelDefinition {
  const uploads = uploadRules(config.schema);

  return {
    plugin: config.plugin,
    operation: config.operation,
    key: config.schema.info.name,
    kind: config.schema.info.kind,
    displayName: config.schema.info.displayName,
    schema: config.schema,
    input: inputValidator(config.schema),
    uploads,
    options: optionsValidator(config.schema),
    billingInputs: ({ options, uploadCount }) => ({
      ...(options as Record<string, unknown>),
      image: uploadCount > 0,
    }),
    pricedByImageSize: false,
    pricedByVideoLength: false,
    pricedByReferenceVideoLength: false,
    pricedByInputMegapixels: false,
    priceMultiplier: (facts) => {
      if (!config.pricePerImage) return 1;
      const count = Number(facts[config.pricePerImage.countField]);
      return Number.isInteger(count) && count > 0 ? count : 1;
    },
    async requestPrediction({ fal, vertex, input, webhook, useFalForVertexModels }) {
      const refs = imageUrls(input);
      if (useFalForVertexModels && config.falModelId) {
        const route =
          refs.length > 0 ? `${config.falModelId}/edit` : config.falModelId;
        const submitted = await fal.submit(route, falImagePayload(input), webhook);
        return {
          requestId: submitted.requestId,
          output: { [FAL_ROUTE_KEY]: config.falModelId },
        };
      }
      if (!vertex)
        throw new VertexError(
          "Vertex is not configured for image generation",
          false,
        );
      if (refs.length > config.maxVertexImages)
        throw new VertexError(
          `This Vertex model accepts at most ${config.maxVertexImages} reference images`,
          false,
        );

      const images = await Promise.all(refs.map(readImage));
      const outputUriPrefix = vertex.outputUri();
      const generated = await vertex.generateImages({
        model: config.modelId,
        prompt: String(input.prompt),
        images,
        aspectRatio: config.aspectRatio(input),
        imageSize: config.imageSize(input),
        count: Number(input.num_images) || 1,
        outputUriPrefix,
        persistOutput: config.persistOutput,
      });
      if (!generated.length)
        throw new VertexError("Vertex returned no generated images", false);
      return {
        requestId: `vertex:image:${randomUUID()}`,
        output: {
          images: generated.map((image) => ({
            gcsUri: image.gcsUri,
            mimeType: image.mimeType,
          })),
        },
      };
    },
    async checkPredictionStatus({ fal, requestId, output }): Promise<FalStatus> {
      const falRoute = storedFalModelId(output);
      if (falRoute) return fal.status(falRoute, requestId);
      if (requestId.startsWith("vertex:image:"))
        return outputImages(output).length ? "COMPLETED" : "IN_PROGRESS";
      throw new VertexError("Invalid Vertex image request id", false);
    },
    async getPredictionResult({
      fal,
      vertex,
      requestId,
      output,
    }): Promise<FalResult> {
      const falRoute = storedFalModelId(output);
      if (falRoute) return fal.result(falRoute, requestId);
      if (!requestId.startsWith("vertex:image:"))
        return { ok: false, message: "Invalid Vertex image request id" };
      if (!vertex) return { ok: false, message: "Vertex is not configured" };
      const images = outputImages(output);
      if (!images.length)
        return { ok: false, message: "Vertex returned no generated images" };
      const downloaded = await Promise.all(
        images.map(async (image) => ({
          bytes: await vertex.downloadGcsUri(image.gcsUri),
          mimeType: image.mimeType,
        })),
      );
      return { ok: true, data: { images: downloaded } };
    },
    async cancelPrediction({ fal, requestId, output }) {
      const falRoute = storedFalModelId(output);
      if (falRoute) {
        await fal.cancel(falRoute, requestId);
        return;
      }
      if (!requestId.startsWith("vertex:image:"))
        throw new VertexError("Invalid Vertex image request id", false);
    },
    parseOutput(data) {
      const images = (data as { images?: unknown } | null)?.images;
      if (
        Array.isArray(images) &&
        images.every(
          (image) =>
            !!image &&
            typeof image === "object" &&
            typeof (image as { url?: unknown }).url === "string",
        )
      ) {
        const flags = (data as { has_nsfw_concepts?: unknown } | null)
          ?.has_nsfw_concepts;
        const isBlocked = (index: number) =>
          Array.isArray(flags) && flags[index] === true;
        return {
          outputs: images
            .filter((_, index) => !isBlocked(index))
            .map((image) => ({
              url: (image as { url: string }).url,
              mimeType:
                (image as { content_type?: string }).content_type ??
                "image/png",
            })),
          blockedCount: images.filter((_, index) => isBlocked(index)).length,
        };
      }
      if (
        Array.isArray(images) &&
        images.every(
          (image) =>
            !!image &&
            typeof image === "object" &&
            Buffer.isBuffer((image as { bytes?: unknown }).bytes),
        )
      ) {
        return {
          outputs: images.map((image) => ({
            bytes: (image as { bytes: Buffer }).bytes,
            mimeType: (image as { mimeType?: string }).mimeType ?? "image/png",
          })),
          blockedCount: 0,
        };
      }
      throw new OutputInvalidError("Vertex image output is invalid");
    },
    timeoutMinutes: 10,
  };
}
