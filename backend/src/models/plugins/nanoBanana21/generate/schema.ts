import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's nanoBanana21_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "nanoBanana21_generate",
    displayName: "Nano Banana 2.1",
    kind: "image",
    category: ["text-to-image", "image-to-image"],
    description:
      "Generate images from text prompts or edit existing images using Google's Nano Banana 2.1 model.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/t.resize(h:360,w:540)/prediction_api_banner_images/nanobananapro.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/google.svg",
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
      maxItems: 14,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Vertex AI takes inline images up to 256 MB (documented); 20 MB each is our own pick.
        maxFileBytes: 20 * 1024 * 1024,
        // The owner's pick: 100 MB. Raw 100 MB is about 133 MB as base64 and roughly 530 MiB peak per Vertex job.
        maxTotalBytes: 100 * 1024 * 1024,
      },
    },
    aspect_ratio: {
      type: "string",
      description: "The aspect ratio of the generated image",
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
        "4:1",
        "1:4",
        "1:8",
        "8:1",
      ],
      default: "16:9",
    },
    output_resolution: {
      type: "string",
      description: "Output image resolution",
      enum: ["1K", "2K", "4K"],
      default: "1K",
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
  // fal bills each reference image as input tokens in addition to every output image.
  billing: { units: ["images", "input_images"] },
};
