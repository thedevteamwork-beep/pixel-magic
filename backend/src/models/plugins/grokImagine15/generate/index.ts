import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's grokImagine15 plugin.
const APP = "xai/grok-imagine-video/v1.5";

// References make it reference-to-video (and win over a start frame); a start frame, image-to-video.
const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length
    ? "reference-to-video"
    : input.image
      ? "image-to-video"
      : "text-to-video";

export const grokImagine15Generate = defineFalModel({
  plugin: "grokImagine15",
  operation: "generate",
  schema,
  endpoint: (input) => `${APP}/${mode(input)}`,
  app: APP,
  payload: (input) => {
    const references = imageUrls(input.reference_images);
    const base = { prompt: input.prompt, duration: Number(input.duration) };
    if (references.length)
      return {
        ...base,
        // fal rejects 1080p with references.
        resolution: input.resolution === "1080p" ? "720p" : input.resolution,
        aspect_ratio: input.aspect_ratio,
        reference_image_urls: references,
      };
    // A start frame sets the shape, so no aspect ratio is sent.
    if (input.image)
      return {
        ...base,
        resolution: input.resolution,
        image_url: input.image,
      };
    return {
      ...base,
      resolution: input.resolution,
      aspect_ratio: input.aspect_ratio,
    };
  },
  output: "video",
  // The resolution and the length in seconds are what the mapping prices on.
  // `references` (reference-to-video) is what adds the per-image fee, a start frame does not.
  billing: ({ options, uploadCount, uploads }) => ({
    ...options,
    image: uploadCount > 0,
    references: (uploads.reference_images ?? 0) > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
