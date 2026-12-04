import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's flux3 plugin.
const APP = "blackforestlabs/flux-3";

// Two frames make it first-last-frame; one, image-to-video. An end frame alone is ignored.
const mode = (input: Record<string, unknown>) =>
  input.image
    ? input.end_image
      ? "first-last-frame-to-video"
      : "image-to-video"
    : "text-to-video";

export const flux3Generate = defineFalModel({
  plugin: "flux3",
  operation: "generate",
  schema,
  endpoint: (input) => `${APP}/${mode(input)}`,
  app: APP,
  payload: (input) => {
    const base = {
      prompt: input.prompt,
      duration: Number(input.duration),
      resolution: input.resolution,
      aspect_ratio: input.aspect_ratio,
      generate_audio: input.audio,
    };
    if (!input.image) return base;
    if (!input.end_image) return { ...base, image_url: input.image };
    return {
      ...base,
      start_image_url: input.image,
      end_image_url: input.end_image,
    };
  },
  output: "video",
  // The resolution, audio and the length in seconds are what the mapping prices on.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    audio: Boolean(options.audio),
    duration: Number(options.duration),
  }),
});
