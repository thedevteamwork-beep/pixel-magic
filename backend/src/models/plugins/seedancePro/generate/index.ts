import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's seedancePro plugin (its fal path; Pixelbin tries BytePlus first and falls back to fal).
const BASE = "fal-ai/bytedance/seedance/v1/pro";

export const seedanceProGenerate = defineFalModel({
  plugin: "seedancePro",
  operation: "generate",
  schema,
  endpoint: (input) =>
    `${BASE}/${input.image ? "image-to-video" : "text-to-video"}`,
  app: "fal-ai/bytedance",
  payload: (input) => ({
    prompt: input.prompt,
    resolution: input.resolution,
    aspect_ratio: input.aspect_ratio,
    duration: input.duration,
    ...(input.image ? { image_url: input.image } : {}),
    ...(input.image && input.end_image
      ? { end_image_url: input.end_image }
      : {}),
  }),
  output: "video",
  // As Pixelbin bills it: per second, by resolution.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
