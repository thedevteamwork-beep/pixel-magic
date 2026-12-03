import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's hailuo3 plugin (its reference video and audio inputs are not ported).
const APP = "minimax/h3";

const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length
    ? "reference-to-video"
    : input.image
      ? "image-to-video"
      : "text-to-video";

export const hailuo3Generate = defineFalModel({
  plugin: "hailuo3",
  operation: "generate",
  schema,
  // References make it reference-to-video; a start frame, image-to-video.
  endpoint: (input) => `${APP}/${mode(input)}`,
  app: APP,
  payload: (input) => {
    const references = imageUrls(input.reference_images);
    const base = {
      prompt: input.prompt,
      resolution: input.resolution,
      duration: input.duration,
    };
    if (references.length)
      return {
        ...base,
        aspect_ratio: input.aspect_ratio,
        reference_image_urls: references,
      };
    if (input.image)
      return {
        ...base,
        image_url: input.image,
        ...(input.end_image ? { end_image_url: input.end_image } : {}),
      };
    // "adaptive" follows the frames, so text-to-video has nothing to follow and leaves it out.
    return {
      ...base,
      ...(input.aspect_ratio !== "adaptive"
        ? { aspect_ratio: input.aspect_ratio }
        : {}),
    };
  },
  output: "video",
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
