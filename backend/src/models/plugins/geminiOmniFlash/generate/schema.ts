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
    // Google's Vertex AI model page: up to 10 images per prompt, 20 MB per file for inline data (30 MB from Cloud Storage;
    // we send inline). The AI Studio page says 6, the Vertex page, which we call, says 10. HEIC and HEIF are also listed there,
    // but our uploads take only JPEG, PNG and WebP.
    reference_images: referenceImagesField(10, false, {
      maxFileBytes: 20 * 1024 * 1024,
      // Pixelbin documents 25 MB in total; Google's page gives no total.
      maxTotalBytes: 25 * 1024 * 1024,
    }),
    // Google's Vertex AI model page (docs.cloud.google.com/gemini/platform/models/gemini/omni-1-2-flash): up to 3 videos per
    // prompt, each up to 15 seconds as an input video for editing. The AI Studio page (aistudio.google.com/docs/omni) says
    // reference clips are up to 3 seconds and a 11 to 15 second output takes one; the Vertex page, which is what we call,
    // does not say so, so we follow it. A clip Google rejects fails the job and the credits are refunded.
    reference_videos: referenceVideosField(3, {
      // Google documents no size limit. Our own pick: the clip is sent inline as base64.
      maxFileBytes: 20 * 1024 * 1024,
      // Derived: 3 clips x 20 MB.
      maxTotalBytes: 60 * 1024 * 1024,
      maxSeconds: 15,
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
  // A reference video's seconds and each reference image are billed as input tokens. The browser sends the
  // clip seconds with the estimate; the image count comes from the uploads.
  billing: {
    units: ["duration", "input_images"],
    estimate: ["referenceVideoSeconds"],
  },
};
