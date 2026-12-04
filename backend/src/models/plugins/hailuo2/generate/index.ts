import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's hailuo2 plugin.
const BASE = "fal-ai/minimax/hailuo-02/pro";

export const hailuo2Generate = defineFalModel({
  plugin: "hailuo2",
  operation: "generate",
  schema,
  endpoint: (input) =>
    `${BASE}/${input.image ? "image-to-video" : "text-to-video"}`,
  app: "fal-ai/minimax",
  // The Pro tier is fixed at 1080p and 5 seconds, so fal takes only the prompt and the frames.
  payload: (input) => ({
    prompt: input.prompt,
    ...(input.image
      ? {
          image_url: input.image,
          ...(input.end_image ? { end_image_url: input.end_image } : {}),
        }
      : {}),
  }),
  output: "video",
  // As Pixelbin bills it: the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    duration: Number(options.duration),
  }),
});
