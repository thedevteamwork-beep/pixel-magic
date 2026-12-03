import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's ideogramV4 plugin.
const APP = "ideogram/v4";

// fal's named sizes for the schema's aspect ratios.
const IMAGE_SIZE: Record<string, string> = {
  "1:1": "square_hd",
  "3:4": "portrait_4_3",
  "4:3": "landscape_4_3",
  "9:16": "portrait_16_9",
  "16:9": "landscape_16_9",
};

// The quality option picks how fast, and so how good, the rendering is.
const RENDERING_SPEED: Record<string, string> = {
  low: "TURBO",
  medium: "BALANCED",
  high: "QUALITY",
};

/** "auto" follows the input image when there is one; with none, Pixelbin sends 16:9. */
function imageSize(aspectRatio: string, hasImage: boolean): string {
  if (aspectRatio === "auto") return hasImage ? "auto" : IMAGE_SIZE["16:9"]!;
  return IMAGE_SIZE[aspectRatio] ?? "square_hd";
}

export const ideogramV4Generate = defineFalModel({
  plugin: "ideogramV4",
  operation: "generate",
  schema,
  // An image makes it image-to-image.
  endpoint: (input) =>
    imageUrls(input.images).length ? `${APP}/image-to-image` : APP,
  app: APP,
  payload: (input) => {
    const [image] = imageUrls(input.images);
    return {
      prompt: input.prompt,
      image_size: imageSize(input.aspect_ratio as string, Boolean(image)),
      rendering_speed: RENDERING_SPEED[input.quality as string],
      acceleration: "none",
      num_images: 1,
      // On, unlike Pixelbin: the safety checker is never turned off here (see fluxSchnell).
      enable_safety_checker: true,
      output_format: input.output_format,
      ...(image ? { image_url: image } : {}),
    };
  },
  output: "images",
  // Priced on quality, an option; the default facts include it.
});
