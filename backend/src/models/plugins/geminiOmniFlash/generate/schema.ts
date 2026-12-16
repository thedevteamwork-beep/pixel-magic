import type { ModelSchema } from "../../../types.js";
import {
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's geminiOmniFlash_generate schema (image_urls, video_urls).
// Runs on Vertex AI, which takes the references inline (base64); fal cannot, so a job with references never falls back to fal.
export const schema: ModelSchema = {
  info: {
    name: "geminiOmniFlash_generate",
    displayName: "Gemini Omni Flash",
    kind: "video",
    category: ["text-to-video", "reference-to-video"],
    description:
      "Generate short videos with synchronized audio using Google's Gemini Omni Flash model. Add reference images or a reference clip to keep a person, product or style.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/google.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Describe the video to generate",
      required: true,
      maxLength: 5000,
    },
    reference_images: referenceImagesField(10, false, {
      // Pixelbin documents 25 MB in total (high confidence); one file cannot exceed that, and 25 MB is under our 30 MB ceiling.
      maxFileBytes: 25 * 1024 * 1024,
      maxTotalBytes: 25 * 1024 * 1024,
    }),
    reference_videos: referenceVideosField(1, {
      // Not documented by Pixelbin. Our own pick: the clip is sent inline as base64 and 10.5 s is a few MB.
      maxFileBytes: 30 * 1024 * 1024,
      // Pixelbin: maxDuration 10.5 seconds, no minimum ("Up to 10 seconds").
      maxSeconds: 10.5,
    }),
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
