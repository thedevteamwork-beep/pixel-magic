import type { ModelSchema } from "../../../types.js";
import {
  BYTEDANCE_REFERENCE_PIXELS,
  SEEDANCE_AUDIO_RULES,
  endImageField,
  referenceAudioField,
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's seedance2Fast_generate transformation schema.
// Runs on BytePlus: reference_images, reference_videos (Pixelbin's video_urls) and reference_audio (audio_urls) are content items.
// Audio needs at least one reference image or video (checked when the job is created).
export const schema: ModelSchema = {
  info: {
    name: "seedance2Fast_generate",
    displayName: "Seedance 2.0 Fast",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Seedance 2.0 Fast, optimized for lower latency and cost while maintaining high quality video generation.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/seedance2Fast.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/seedance.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The text prompt to guide video generation.",
      required: true,
      maxLength: 5000,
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
        // BytePlus documents under 30 MB per image (high confidence), the same as our ceiling.
        maxFileBytes: 30 * 1024 * 1024,
        // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
        ...BYTEDANCE_REFERENCE_PIXELS,
      },
    },
    end_image: endImageField({
      // BytePlus documents under 30 MB per image (high confidence), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
      ...BYTEDANCE_REFERENCE_PIXELS,
    }),
    reference_images: referenceImagesField(9, false, {
      // BytePlus documents under 30 MB per image (high confidence), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // BytePlus documents a 64 MB request body for all Seedance models.
      maxTotalBytes: 64 * 1024 * 1024,
      // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
      ...BYTEDANCE_REFERENCE_PIXELS,
    }),
    reference_videos: referenceVideosField(3, {
      // Pixelbin documents 200 MB per clip; our ceiling for one clip is 100 MB, so 100 MB applies.
      maxFileBytes: 100 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 3 x 100 MB = 300 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // Pixelbin: each clip 2 to 15 seconds, 15 seconds in all (its 24 to 60 fps range is not checked).
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    }),
    reference_audio: referenceAudioField(3, {
      // Pixelbin documents 15 MB per file.
      maxFileBytes: 15 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 3 x 15 MB = 45 MB.
      maxTotalBytes: 45 * 1024 * 1024,
      // Pixelbin: each file 2 to 15 seconds, 15 seconds in all.
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    }),
    resolution: {
      type: "string",
      description:
        "Video resolution - 480p for faster generation, 720p for higher quality.",
      enum: ["480p", "720p"],
      default: "720p",
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
      default: "16:9",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: ["4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"],
      default: "5",
    },
    audio: {
      type: "boolean",
      description: "Whether to generate synchronized audio for the video.",
      default: false,
    },
  },
  rules: SEEDANCE_AUDIO_RULES,
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  // A reference video's seconds are billed, so the browser sends them with the estimate.
  billing: { units: ["duration"], estimate: ["referenceVideoSeconds"] },
};
