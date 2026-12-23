import type { ModelSchema } from "../../../types.js";
import {
  BYTEDANCE_REFERENCE_PIXELS,
  SEEDANCE_AUDIO_RULES,
  endImageField,
  referenceAudioField,
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's seedance26_generate transformation schema.
// Runs on BytePlus: reference_images, reference_videos (Pixelbin's video_urls) and reference_audio (audio_urls) are content items.
// Audio needs at least one reference image or video (checked when the job is created).
export const schema: ModelSchema = {
  info: {
    name: "seedance26_generate",
    displayName: "Seedance 2.6",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "Seedance 2.6 generates videos from text, images, or multimodal image and video references with optional native audio.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/seedance26.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/seedance.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The text prompt used to generate the video.",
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
        // Pixelbin documents 25 MB for each image.
        maxFileBytes: 25 * 1024 * 1024,
        // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
        ...BYTEDANCE_REFERENCE_PIXELS,
      },
    },
    end_image: endImageField({
      // Pixelbin documents 25 MB for each image.
      maxFileBytes: 25 * 1024 * 1024,
      // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
      ...BYTEDANCE_REFERENCE_PIXELS,
    }),
    reference_images: referenceImagesField(30, false, {
      // Pixelbin documents 25 MB for each image.
      maxFileBytes: 25 * 1024 * 1024,
      // Pixelbin documents 30 MB for all the reference images together.
      maxTotalBytes: 30 * 1024 * 1024,
      // BytePlus documents 300 to 6000 px on each side (also for start and end frames).
      ...BYTEDANCE_REFERENCE_PIXELS,
    }),
    reference_videos: referenceVideosField(10, {
      // Pixelbin documents 200 MB per clip; our ceiling for one clip is 100 MB, so 100 MB applies.
      maxFileBytes: 100 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 10 x 100 MB = 1000 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // Pixelbin: each clip 2 to 30 seconds, 30 seconds in all.
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    }),
    reference_audio: referenceAudioField(10, {
      // Pixelbin documents 15 MB per file.
      maxFileBytes: 15 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 10 x 15 MB = 150 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // Pixelbin: each file 2 to 30 seconds, 30 seconds in all.
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    }),
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["720p", "1080p", "4k"],
      default: "720p",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds.",
      // 4 to 30 seconds.
      enum: Array.from({ length: 27 }, (_, index) => `${index + 4}`),
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video. First-frame and first-last-frame generations automatically follow the first image's aspect ratio.",
      enum: ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
      default: "16:9",
    },
    audio: {
      type: "boolean",
      description: "Whether to generate synchronized audio.",
      default: true,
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
