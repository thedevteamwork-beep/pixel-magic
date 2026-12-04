import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's veo2 plugin (its fal path; Pixelbin tries Vertex AI first and falls back to fal).
const APP = "fal-ai/veo2";

export const veo2Generate = defineFalModel({
  plugin: "veo2",
  operation: "generate",
  schema,
  endpoint: (input) => (input.image ? `${APP}/image-to-video` : APP),
  app: APP,
  payload: (input) => ({
    prompt: input.prompt,
    // fal takes "5s".."8s"; Pixelbin's fallback sent the bare number, which fal rejects.
    duration: `${String(input.duration)}s`,
    aspect_ratio: input.aspect_ratio,
    ...(input.image ? { image_url: input.image } : {}),
  }),
  output: "video",
  // As Pixelbin bills it: the length in seconds, at one flat rate.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    duration: Number(options.duration),
  }),
});
