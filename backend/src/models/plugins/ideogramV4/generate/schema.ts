import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's ideogramV4_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "ideogramV4_generate",
    displayName: "Ideogram V4",
    kind: "image",
    category: ["text-to-image", "image-to-image"],
    description:
      "Generate or edit high-quality images, posters, logos, and text-focused designs with Ideogram V4.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/ideogramV4.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/ideogram.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The prompt to generate or edit an image from",
      required: true,
      maxLength: 5000,
    },
    images: {
      type: "image",
      description:
        "An image to edit or guide the result. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Our own pick (not documented by the provider): 20 MB per image.
        maxFileBytes: 20 * 1024 * 1024,
      },
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated image",
      enum: ["auto", "1:1", "3:4", "4:3", "9:16", "16:9"],
      default: "1:1",
    },
    quality: {
      type: "string",
      description: "Quality for the generated image",
      enum: ["low", "medium", "high"],
      default: "medium",
    },
    output_format: {
      type: "string",
      description: "Format of the generated image",
      enum: ["jpeg", "png"],
      default: "jpeg",
    },
  },
  output: {
    description: "The generated images",
    mimeTypes: ["image/jpeg", "image/png"],
  },
  billing: { units: ["images"] },
};
