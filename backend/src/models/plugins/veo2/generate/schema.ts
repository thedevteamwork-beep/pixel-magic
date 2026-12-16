import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's veo2_generate transformation schema.
// Not ported: end_image (only Pixelbin's Vertex AI path used it; fal's Veo 2 has no end frame).
export const schema: ModelSchema = {
  info: {
    name: "veo2_generate",
    displayName: "Google Veo 2",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Veo 2 creates videos from images with realistic motion and very high quality output.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/veo2.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/google.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of what you want to generate",
      required: true,
      maxLength: 5000,
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["9:16", "16:9"],
      default: "16:9",
    },
    image: {
      type: "image",
      description:
        "Start frame to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Pixelbin config: 20 MB (Google's Veo 2 docs were not found; low confidence).
        maxFileBytes: 20 * 1024 * 1024,
      },
    },
    duration: {
      type: "string",
      description: "Duration of the generated video",
      enum: ["5", "6", "7", "8"],
      default: "5",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
