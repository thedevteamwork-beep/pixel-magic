import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's recraftV41_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "recraftV41_generate",
    displayName: "Recraft V4.1",
    kind: "image",
    category: ["text-to-image"],
    description: "Generate production-ready raster images with Recraft V4.1.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/recraftV41.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/recraft.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The prompt to generate an image from",
      required: true,
      maxLength: 5000,
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated image",
      enum: ["1:1", "3:4", "4:3", "9:16", "16:9"],
      default: "1:1",
    },
  },
  output: {
    description: "The generated images",
    mimeTypes: ["image/png", "image/jpeg", "image/webp"],
  },
  billing: { units: ["images"] },
};
