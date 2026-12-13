import type { ModelSchema } from "../../../types.js";

export const schema: ModelSchema = {
  info: {
    name: "geminiOmniFlash_generate",
    displayName: "Gemini Omni Flash",
    kind: "video",
    category: ["text-to-video"],
    description:
      "Generate short videos with synchronized audio using Google's Gemini Omni Flash model.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/google.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Describe the video to generate",
      required: true,
      maxLength: 5000,
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["16:9", "9:16"],
      default: "16:9",
    },
    resolution: {
      type: "string",
      description: "Output resolution",
      enum: ["360p", "720p", "1080p", "4k"],
      default: "720p",
    },
    duration: {
      type: "string",
      description: "Video duration in seconds",
      enum: Array.from({ length: 13 }, (_, i) => String(i + 3)),
      default: "8",
    },
  },
  output: { description: "The generated video", mimeTypes: ["video/mp4"] },
  billing: { units: ["duration"] },
};
