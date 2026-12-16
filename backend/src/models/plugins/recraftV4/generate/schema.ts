import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's recraftV4_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "recraftV4_generate",
    displayName: "Recraft V4",
    kind: "image",
    category: ["image-to-image"],
    description:
      "Generate images with Recraft V4 using 1 to 10 images as style references.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/recraftV4.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/recraft.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The prompt to generate an image from",
      required: true,
      maxLength: 5000,
    },
    images: {
      type: "image",
      description: "Style reference images: the look to match, 1 to 10.",
      required: true,
      maxItems: 10,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Recraft API: each file under 20 MB (vendor docs; the fal page is silent).
        maxFileBytes: 20 * 1024 * 1024,
        // Recraft API: 64 MB in total (vendor docs; the fal page is silent).
        maxTotalBytes: 64 * 1024 * 1024,
      },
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
