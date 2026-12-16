import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's wan26 plugin.
const APP = "wan/v2.6";

/** Reference videos make it reference-to-video; a start frame, image-to-video. */
const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_videos).length
    ? "reference-to-video"
    : input.image
      ? "image-to-video"
      : "text-to-video";

export const wan26Generate = defineFalModel({
  plugin: "wan26",
  operation: "generate",
  schema,
  endpoint: (input) => `${APP}/${mode(input)}`,
  app: APP,
  // Pixelbin: reference-to-video sends the videos and the shape only (no image, no audio). Otherwise an image sets its own shape and text-to-video takes an aspect ratio; audio goes on both.
  payload: (input) => {
    const videos = imageUrls(input.reference_videos);
    if (videos.length)
      return {
        prompt: input.prompt,
        duration: input.duration,
        resolution: input.resolution,
        aspect_ratio: input.aspect_ratio,
        video_urls: videos,
      };
    return {
      prompt: input.prompt,
      duration: input.duration,
      resolution: input.resolution,
      ...(input.image
        ? { image_url: input.image }
        : { aspect_ratio: input.aspect_ratio }),
      ...(input.reference_audio ? { audio_url: input.reference_audio } : {}),
    };
  },
  output: "video",
  // As Pixelbin bills it: the resolution and the length in seconds.
  billing: ({ options, uploads }) => ({
    ...options,
    // Videos and audio are not images.
    image: (uploads.image ?? 0) > 0,
    output_resolution: options.resolution as string,
    duration: Number(options.duration),
  }),
});
