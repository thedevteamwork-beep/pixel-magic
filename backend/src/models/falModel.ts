import { z } from "zod";
import { modelBase, type ModelBaseConfig } from "./modelBase.js";
import {
  OutputInvalidError,
  type ModelDefinition,
  type ParsedOutput,
  type PredictionInput,
} from "./types.js";

/**
 * Where a job is submitted. A function picks the endpoint from the input
 * (an image → edit or image-to-video, a resolution → a faster or better tier).
 */
export type FalEndpoint = string | ((input: PredictionInput) => string);

export type FalModelConfig = ModelBaseConfig & {
  endpoint: FalEndpoint;
  /**
   * The fal app (`owner/name`, e.g. "fal-ai/kling-video"). fal tracks a
   * request by its app, ignoring the endpoint's sub-path, so status, result
   * and cancel only need this. Defaults to the endpoint when that is a string.
   */
  app?: string;
  /**
   * The fal request body, from the job's validated input. The image field
   * holds a signed URL (one image) or a list of them (several), never ids.
   */
  payload: (input: PredictionInput) => Record<string, unknown>;
  /** How fal returns the result: a list of images, one image, or a video. */
  output: "images" | "image" | "video";
};

// What fal returns. Extra fields (seeds, timings, descriptions) are ignored.
const falFile = z.object({
  url: z.string().url(),
  content_type: z.string().optional(),
});
const falImages = z.object({
  images: z.array(falFile),
  has_nsfw_concepts: z.array(z.boolean()).optional(),
});
const falVideo = z.object({ video: falFile });
const falImage = z.object({ image: falFile });

function parseImages(key: string, data: unknown): ParsedOutput {
  const parsed = falImages.safeParse(data);
  if (!parsed.success)
    throw new OutputInvalidError(
      `${key} output invalid: ${parsed.error.message}`,
    );
  const { images, has_nsfw_concepts } = parsed.data;
  // fal flags images its safety checker blocked; they are dropped and counted.
  const blocked = (index: number) => has_nsfw_concepts?.[index] === true;
  return {
    outputs: images
      .filter((_, index) => !blocked(index))
      .map((image) => ({
        url: image.url,
        mimeType: image.content_type ?? "image/png",
      })),
    blockedCount: images.filter((_, index) => blocked(index)).length,
  };
}

function parseVideo(key: string, data: unknown): ParsedOutput {
  const parsed = falVideo.safeParse(data);
  if (!parsed.success)
    throw new OutputInvalidError(
      `${key} output invalid: ${parsed.error.message}`,
    );
  const { video } = parsed.data;
  return {
    outputs: [{ url: video.url, mimeType: video.content_type ?? "video/mp4" }],
    blockedCount: 0,
  };
}

function parseImage(key: string, data: unknown): ParsedOutput {
  const parsed = falImage.safeParse(data);
  if (!parsed.success)
    throw new OutputInvalidError(
      `${key} output invalid: ${parsed.error.message}`,
    );
  const { image } = parsed.data;
  return {
    outputs: [{ url: image.url, mimeType: image.content_type ?? "image/png" }],
    blockedCount: 0,
  };
}

const PARSERS = { images: parseImages, image: parseImage, video: parseVideo };

const DEFAULT_TIMEOUT_MINUTES = { images: 10, image: 10, video: 60 } as const;

/** A model that runs on fal's queue: everything but its schema, payload and pricing is shared. */
export function defineFalModel(config: FalModelConfig): ModelDefinition {
  const { schema, endpoint } = config;
  const app =
    config.app ?? (typeof endpoint === "string" ? endpoint : undefined);
  if (!app)
    throw new Error(
      `${schema.info.name}: a model with an endpoint function needs its fal app`,
    );
  const submitTo = (input: PredictionInput) =>
    typeof endpoint === "string" ? endpoint : endpoint(input);

  return {
    ...modelBase(config, DEFAULT_TIMEOUT_MINUTES[config.output]),
    requestPrediction: ({ fal, input, webhook }) =>
      fal.submit(submitTo(input), config.payload(input), webhook),
    checkPredictionStatus: ({ fal, requestId }) => fal.status(app, requestId),
    getPredictionResult: ({ fal, requestId }) => fal.result(app, requestId),
    cancelPrediction: ({ fal, requestId }) => fal.cancel(app, requestId),
    parseOutput: (data) => PARSERS[config.output](schema.info.name, data),
  };
}

/** The image field's signed URLs as a list, whether the model takes one image or several. */
export function imageUrls(value: unknown): string[] {
  if (Array.isArray(value))
    return value.filter((url): url is string => typeof url === "string");
  return typeof value === "string" ? [value] : [];
}
