import type { ModelSchema } from "../../../types.js";

export const schema: ModelSchema = {
  info: {
    name: "kling21_generate",
    displayName: "Kling 2.1 Master",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "The premium endpoint for Kling 2.1, designed for top-tier image-to-video generation with unparalleled motion fluidity, cinematic visuals, and exceptional prompt precision.",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of what you want to generate",
      required: true,
      maxLength: 2500,
    },
    image: {
      type: "image",
      description:
        "Image to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/bmp",
      ],
      limits: {
        // Pixelbin: 10 MB; Kling's own 10 MB is secondhand; fal documents none (medium confidence).
        maxFileBytes: 10 * 1024 * 1024,
        // Pixelbin: 300 to 3850 px (medium confidence; fal is silent).
        minWidth: 300,
        minHeight: 300,
        maxWidth: 3850,
        maxHeight: 3850,
      },
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: ["5", "10"],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video only; an image sets its own)",
      enum: ["9:16", "16:9", "1:1"],
      default: "16:9",
    },
  },
  output: { description: "The generated video", mimeTypes: ["video/mp4"] },
  billing: { units: ["duration"] },
};
