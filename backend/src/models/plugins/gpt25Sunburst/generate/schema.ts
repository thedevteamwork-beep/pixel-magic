import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's gpt25Sunburst_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "gpt25Sunburst_generate",
    displayName: "GPT Image 2.5 Sunburst",
    kind: "image",
    category: ["text-to-image", "image-to-image"],
    description: "Generate or edit images with GPT Image 2.5 Sunburst.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/gpt25.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/sora-logo.svg",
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
      maxItems: 8, // billing prices every option x upload-count combination, which caps this at 50,000
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Our own pick (not documented by the provider): 20 MB per image.
        maxFileBytes: 20 * 1024 * 1024,
        // Derived (no documented combined cap): maxItems x maxFileBytes = 8 x 20 MB, capped at 100 MB.
        maxTotalBytes: 100 * 1024 * 1024,
      },
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated image",
      enum: [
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
      default: "1:1",
    },
    output_resolution: {
      type: "string",
      description: "Output image resolution",
      enum: ["1K", "2K", "4K"],
      default: "1K",
    },
    background: {
      type: "string",
      description: "Background for the generated image",
      enum: ["auto", "transparent", "opaque"],
      default: "auto",
    },
    quality: {
      type: "string",
      description: "Quality for the generated image",
      enum: ["low", "medium", "high", "xhigh", "max"],
      default: "high",
    },
    output_format: {
      type: "string",
      description: "Output format for the images",
      enum: ["jpeg", "png", "webp"],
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
    mimeTypes: ["image/png", "image/jpeg", "image/webp"],
  },
  billing: { units: ["input_images"] },
};
