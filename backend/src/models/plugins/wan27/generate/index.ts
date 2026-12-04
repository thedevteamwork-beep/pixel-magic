import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's wan27 plugin (its audio_url is not ported).
const BASE = "fal-ai/wan/v2.7";

export const wan27Generate = defineFalModel({
  plugin: "wan27",
  operation: "generate",
  schema,
  endpoint: (input) =>
    `${BASE}/${input.image ? "image-to-video" : "text-to-video"}`,
  app: "fal-ai/wan",
  // The end frame only applies to image-to-video (the schema says it needs a start frame).
  payload: (input) => ({
    prompt: input.prompt,
    duration: Number(input.duration),
    resolution: input.resolution,
    aspect_ratio: input.aspect_ratio,
    ...(input.image ? { image_url: input.image } : {}),
    ...(input.image && input.end_image
      ? { end_image_url: input.end_image }
      : {}),
  }),
  output: "video",
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: options.resolution as string,
    duration: Number(options.duration),
  }),
});
