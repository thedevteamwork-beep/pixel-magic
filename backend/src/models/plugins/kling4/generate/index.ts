import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's kling4 plugin.
const APP = "kling/v4";

const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length || imageUrls(input.video).length
    ? "reference-to-video"
    : input.image
      ? "image-to-video"
      : "text-to-video";

export const kling4Generate = defineFalModel({
  plugin: "kling4",
  operation: "generate",
  schema,
  // References (images or clips) make it reference-to-video; a start frame, image-to-video.
  endpoint: (input) => `${APP}/${mode(input)}`,
  app: APP,
  // As Pixelbin sends it; multi_shot, multi_prompt and multi_prompt_duration are not ported.
  payload: (input) => {
    const base = {
      prompt: input.prompt,
      duration: Number(input.duration),
      resolution: input.resolution,
    };
    const references = imageUrls(input.reference_images);
    const clips = imageUrls(input.video);
    if (references.length || clips.length)
      return {
        ...base,
        aspect_ratio: input.aspect_ratio,
        ...(references.length ? { image_urls: references } : {}),
        ...(clips.length ? { video_urls: clips } : {}),
      };
    // A start frame sets the shape; text-to-video needs an aspect ratio.
    if (input.image)
      return {
        ...base,
        start_image_url: input.image,
        ...(input.end_image ? { end_image_url: input.end_image } : {}),
      };
    return { ...base, aspect_ratio: input.aspect_ratio };
  },
  output: "video",
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
