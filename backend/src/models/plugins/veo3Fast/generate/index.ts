import { defineFalModel } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's veo3Fast plugin (its fal path; Pixelbin tries Vertex AI first and falls back to fal).
const APP = "fal-ai/veo3/fast";

export const veo3FastGenerate = defineFalModel({
  plugin: "veo3Fast",
  operation: "generate",
  schema,
  endpoint: (input) => (input.image ? `${APP}/image-to-video` : APP),
  app: "fal-ai/veo3",
  payload: (input) => ({
    prompt: input.prompt,
    // fal takes "4s"/"6s"/"8s"; Pixelbin's fallback sent the bare number, which fal rejects.
    duration: `${String(input.duration)}s`,
    aspect_ratio: input.aspect_ratio,
    resolution: input.resolution,
    generate_audio: input.audio,
    ...(input.image ? { image_url: input.image } : {}),
  }),
  output: "video",
  // As Pixelbin bills it: audio and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
