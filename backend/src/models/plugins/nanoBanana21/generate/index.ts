import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's nanoBanana21 plugin (its fal fallback; Pixelbin tries Vertex AI first).
const APP = "google/nano-banana-2.1";

export const nanoBanana21Generate = defineFalModel({
  plugin: "nanoBanana21",
  operation: "generate",
  schema,
  // References make it an edit.
  endpoint: (input) => (imageUrls(input.images).length ? `${APP}/edit` : APP),
  app: APP,
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      prompt: input.prompt,
      num_images: input.num_images,
      resolution: input.output_resolution,
      aspect_ratio: input.aspect_ratio,
      ...(images.length ? { image_urls: images } : {}),
    };
  },
  output: "images",
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Priced on output_resolution, an option; the default facts include it.
});
