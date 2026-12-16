import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's hailuo3 plugin.
const APP = "minimax/h3";

/** Reference images, videos or audio make it reference-to-video (audio alone does too). */
const hasReferences = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length > 0 ||
  imageUrls(input.reference_videos).length > 0 ||
  imageUrls(input.reference_audio).length > 0;

const mode = (input: Record<string, unknown>) =>
  hasReferences(input)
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
    const videos = imageUrls(input.reference_videos);
    const audio = imageUrls(input.reference_audio);
    const base = {
      prompt: input.prompt,
      resolution: input.resolution,
      duration: input.duration,
    };
    if (hasReferences(input))
      return {
        ...base,
        aspect_ratio: input.aspect_ratio,
        ...(references.length ? { reference_image_urls: references } : {}),
        ...(videos.length ? { reference_video_urls: videos } : {}),
        ...(audio.length ? { reference_audio_urls: audio } : {}),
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
  billing: ({ options, uploads }) => ({
    ...options,
    // Videos and audio are not images.
    image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
