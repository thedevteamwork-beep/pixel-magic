import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's wan22 plugin.
const BASE = "fal-ai/wan/v2.2-a14b";

export const wan22Generate = defineFalModel({
  plugin: "wan22",
  operation: "generate",
  schema,
  endpoint: (input) =>
    `${BASE}/${input.image ? "image-to-video" : "text-to-video"}`,
  app: "fal-ai/wan",
  // The end frame only applies to image-to-video (the schema says it needs a start frame).
  payload: (input) => ({
    prompt: input.prompt,
    resolution: input.resolution,
    aspect_ratio: input.aspect_ratio,
    ...(input.image ? { image_url: input.image } : {}),
    ...(input.image && input.end_image
      ? { end_image_url: input.end_image }
      : {}),
  }),
  output: "video",
  // As Pixelbin bills it: the resolution and the length in seconds (always 5).
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: options.resolution as string,
    duration: Number(options.duration),
  }),
});
