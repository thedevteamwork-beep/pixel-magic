import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's seedream55_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "seedream55_generate",
    displayName: "Seedream 5.5",
    kind: "image",
    category: ["text-to-image", "image-to-image"],
    description: "Generate or edit images using Seedream 5.5 by Bytedance.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/seedream55.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/bytedance.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text prompt for image generation or editing",
      required: true,
      maxLength: 5000,
    },
    images: {
      type: "image",
      description:
        "Reference images to edit or guide the result. Leave them out to generate from the prompt alone.",
      required: false,
      maxItems: 10,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // BytePlus documents 30 MB per image (high confidence), the same as our ceiling.
        maxFileBytes: 30 * 1024 * 1024,
        // Derived (BytePlus documents no combined image cap): maxItems x maxFileBytes = 10 x 30 MB, capped at 100 MB.
        maxTotalBytes: 100 * 1024 * 1024,
      },
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated image",
      enum: [
        "auto",
        "1:1",
        "2:3",
        "3:2",
        "3:4",
        "4:3",
        "4:5",
        "5:4",
        "9:16",
        "16:9",
        "21:9",
      ],
      default: "auto",
    },
    output_resolution: {
      type: "string",
      description: "Output image resolution",
      enum: ["1K", "1.5K", "2K"],
      default: "2K",
    },
    background: {
      type: "string",
      description: "Whether the generated image has a transparent background",
      enum: ["auto", "transparent", "opaque"],
      default: "auto",
    },
    output_format: {
      type: "string",
      description: "File format of the generated image",
      enum: ["png", "jpeg"],
      default: "png",
    },
    num_images: {
      type: "integer",
      description: "How many images to generate",
      minimum: 1,
      maximum: 4,
      default: 1,
    },
  },
  output: {
    description: "The generated images",
    mimeTypes: ["image/png", "image/jpeg"],
  },
  billing: { units: ["input_images"] },
};
