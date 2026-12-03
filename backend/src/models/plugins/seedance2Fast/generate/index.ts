import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's seedance2Fast plugin (its fal path; Pixelbin tries BytePlus first and falls back to fal).
const APP = "bytedance/seedance-2.0";
const BASE = `${APP}/fast`;

const mode = (input: Record<string, unknown>) =>
  imageUrls(input.reference_images).length
    ? "reference-to-video"
    : input.image
      ? "image-to-video"
      : "text-to-video";

export const seedance2FastGenerate = defineFalModel({
  plugin: "seedance2Fast",
  operation: "generate",
  schema,
  // References make it reference-to-video; a start frame, image-to-video.
  endpoint: (input) => `${BASE}/${mode(input)}`,
  app: APP,
  payload: (input) => {
    const references = imageUrls(input.reference_images);
    const base = {
      prompt: input.prompt,
      resolution: input.resolution,
      aspect_ratio: input.aspect_ratio,
      duration: input.duration,
      generate_audio: input.audio,
    };
    if (references.length) return { ...base, image_urls: references };
    if (!input.image) return base;
    return {
      ...base,
      image_url: input.image,
      ...(input.end_image ? { end_image_url: input.end_image } : {}),
    };
  },
  output: "video",
  // Billed like seedance2. There is no reference-video input here, so `video` is always false.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    video: false,
    duration: Number(options.duration),
  }),
});
