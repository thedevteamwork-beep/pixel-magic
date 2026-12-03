import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's kling26 plugin (its motion-control path is not ported; Kling 3.0 Motion Control covers it).
const BASE = "fal-ai/kling-video/v2.6/pro";

export const kling26Generate = defineFalModel({
  plugin: "kling26",
  operation: "generate",
  schema,
  endpoint: (input) =>
    `${BASE}/${input.image ? "image-to-video" : "text-to-video"}`,
  app: "fal-ai/kling-video",
  // An image sets its own shape; text-to-video needs an aspect ratio.
  // An end frame can't be combined with audio, so it is sent only without audio.
  payload: (input) => ({
    prompt: input.prompt,
    duration: input.duration,
    generate_audio: input.audio,
    ...(input.image
      ? {
          start_image_url: input.image,
          ...(input.end_image && !input.audio
            ? { end_image_url: input.end_image }
            : {}),
        }
      : { aspect_ratio: input.aspect_ratio }),
  }),
  output: "video",
  // As Pixelbin bills it: audio and the length in seconds. There is no input clip here, so `video` is always false.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    video: false,
    duration: Number(options.duration),
  }),
});
