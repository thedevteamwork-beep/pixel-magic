import type { ModelSchema } from "../../../types.js";
import { endImageField, FRAME_TYPES } from "../../../videoInputs.js";

// Ported from Pixelbin's kling3_generate transformation schema (Kling 3.0 Omni).
// end_image is sent as end_image_url.
export const schema: ModelSchema = {
  info: {
    name: "kling3_generate",
    displayName: "Kling 3.0 Omni",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Kling 3.0 Omni generates text-to-video and image-to-video outputs across Standard, Pro and 4K tiers.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/kling.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of what you want to generate",
      required: true,
      maxLength: 2500,
    },
    multi_shot: {
      type: "boolean",
      description: "Whether to use shot-wise prompts for generation.",
      default: false,
    },
    multi_prompt: {
      type: "string",
      description:
        "JSON array of shots, each {prompt, duration}. Mutually exclusive with prompt.",
      maxLength: 10000,
    },
    shot_type: {
      type: "string",
      description: "The type of multi-shot video generation.",
      enum: ["customize", "intelligent"],
      default: "customize",
    },
    image: {
      type: "image",
      description:
        "Start frame to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [...FRAME_TYPES],
      limits: {
        // fal OpenAPI documents 50 MB; our ceiling for one image is 30 MB, so 30 MB applies (Kling's own 10 MB is secondhand).
        maxFileBytes: 30 * 1024 * 1024,
        // fal OpenAPI: at least 300 px.
        minWidth: 300,
        minHeight: 300,
      },
    },
    end_image: endImageField({
      // fal OpenAPI documents 50 MB; our ceiling for one image is 30 MB, so 30 MB applies (Kling's own 10 MB is secondhand).
      maxFileBytes: 30 * 1024 * 1024,
      // fal OpenAPI: at least 300 px.
      minWidth: 300,
      minHeight: 300,
    }),
    resolution: {
      type: "string",
      description:
        "Video tier and resolution. Standard generates 720p, Pro generates 1080p, and 4K generates 2160p.",
      enum: ["720p", "1080p", "2160p"],
      default: "1080p",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: [
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "10",
        "11",
        "12",
        "13",
        "14",
        "15",
      ],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video only; an image sets its own)",
      enum: ["16:9", "9:16", "1:1"],
      default: "16:9",
    },
    audio: {
      type: "boolean",
      description: "Whether to generate audio for the video.",
      default: false,
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
