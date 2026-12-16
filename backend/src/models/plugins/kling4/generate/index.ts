import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's kling4 plugin.
const APP = "kling/v4";

const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length ||
  imageUrls(input.reference_videos).length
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
  payload: (input) => {
    const duration = Number(input.duration);
    const references = imageUrls(input.reference_images);
    const clips = imageUrls(input.reference_videos);

    const imageFields =
      references.length || clips.length
        ? {
            aspect_ratio: input.aspect_ratio,
            ...(references.length ? { image_urls: references } : {}),
            ...(clips.length ? { video_urls: clips } : {}),
          }
        : input.image
          ? {
              start_image_url: input.image,
              ...(input.end_image ? { end_image_url: input.end_image } : {}),
            }
          : { aspect_ratio: input.aspect_ratio };

    if (
      input.multi_shot &&
      typeof input.multi_prompt === "string" &&
      input.multi_prompt
    ) {
      const shots = JSON.parse(input.multi_prompt) as {
        prompt: string;
        duration: number;
      }[];
      return {
        multi_prompt: shots.map((s) => ({
          prompt: s.prompt,
          duration: Number(s.duration),
        })),
        duration,
        resolution: input.resolution,
        ...imageFields,
      };
    }

    return {
      prompt: input.prompt,
      duration,
      resolution: input.resolution,
      ...imageFields,
    };
  },
  output: "video",
  // A reference video makes it cheaper per second, but fal bills the video's seconds too (the `video_seconds` unit).
  billing: ({ options, uploads }) => ({
    ...options,
    image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
    video: (uploads.reference_videos ?? 0) > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
