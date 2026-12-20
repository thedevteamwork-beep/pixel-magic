import type { ModelSchema } from "../../../types.js";

const PHOTOS = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MB = 1024 * 1024;

// Gemini takes about 20 MB of inline data in one call (photos go inline as base64),
// so the three photo fields together stay under 15 MB of raw bytes (5 + 3 + 4 x 1.5 = 14).
export const schema: ModelSchema = {
  info: {
    name: "marketingPrompt_advertisement",
    displayName: "Ad prompt",
    kind: "text",
    category: ["text"],
    description:
      "Writes the prompt for a video ad from a brief, the product photo, a character photo and a template's preview video.",
  },
  input: {
    brief: {
      type: "string",
      description:
        "Everything about the ad: the template, the format and what the user asked for",
      required: true,
      maxLength: 30000,
    },
    duration: {
      type: "string",
      description: "The ad's length in seconds, such as 8",
      required: true,
      maxLength: 3,
    },
    characters_limit: {
      type: "integer",
      description: "The longest prompt to write, in characters",
      minimum: 1,
      maximum: 15000,
      default: 5000,
    },
    product: {
      type: "image",
      description: "The product's photo (@Image1)",
      required: true,
      maxItems: 1,
      supportedContentTypes: PHOTOS,
      limits: { maxFileBytes: 5 * MB },
    },
    avatar: {
      type: "image",
      description: "The character's photo (@Image2)",
      required: false,
      maxItems: 1,
      supportedContentTypes: PHOTOS,
      limits: { maxFileBytes: 3 * MB },
    },
    references: {
      type: "image",
      description: "More reference photos, after the product and the character",
      required: false,
      maxItems: 4,
      supportedContentTypes: PHOTOS,
      limits: { maxFileBytes: 1.5 * MB, maxTotalBytes: 6 * MB },
    },
    template_video_url: {
      type: "string",
      description: "The template's preview video, as a /media/assets/ path",
      required: false,
      maxLength: 2048,
    },
  },
  output: { description: "The ad prompt, as text", mimeTypes: ["text/plain"] },
  billing: { units: ["images"] },
};
