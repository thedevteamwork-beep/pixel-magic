import type { ModelSchema } from "../../../types.js";
import {
  endImageField,
  FRAME_TYPES,
  referenceAudioField,
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's hailuo3_generate transformation schema.
// reference_videos and reference_audio are sent as reference_video_urls and reference_audio_urls. end_image is sent as end_image_url.
export const schema: ModelSchema = {
  info: {
    name: "hailuo3_generate",
    displayName: "MiniMax Hailuo H3",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "MiniMax Hailuo H3 generates videos with native stereo audio from text, first and end frames, or reference images.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/hailuo.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "Text description of what you want to generate. With reference images, refer to them as @Image1, @Image2…",
      required: true,
      maxLength: 7000,
    },
    image: {
      type: "image",
      description:
        "Start frame to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [...FRAME_TYPES],
      limits: {
        // MiniMax documents 30 MB per file (vendor docs; fal is silent), the same as our ceiling.
        maxFileBytes: 30 * 1024 * 1024,
        // MiniMax docs: 256 to 5760 px on each side.
        minWidth: 256,
        minHeight: 256,
        maxWidth: 5760,
        maxHeight: 5760,
      },
    },
    end_image: endImageField({
      // MiniMax documents 30 MB per file (vendor docs; fal is silent), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // MiniMax docs: 256 to 5760 px on each side.
      minWidth: 256,
      minHeight: 256,
      maxWidth: 5760,
      maxHeight: 5760,
    }),
    reference_images: referenceImagesField(5, false, {
      // MiniMax documents 30 MB per file (vendor docs; fal is silent), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // MiniMax documents a 64 MB request body for all inputs (vendor docs).
      maxTotalBytes: 64 * 1024 * 1024,
      // MiniMax docs: 256 to 5760 px on each side.
      minWidth: 256,
      minHeight: 256,
      maxWidth: 5760,
      maxHeight: 5760,
    }),
    reference_videos: referenceVideosField(3, {
      // Pixelbin sets no per-file size, only 50 MB in all, so one clip can be at most 50 MB.
      maxFileBytes: 50 * 1024 * 1024,
      // Pixelbin: 50 MB for all clips together.
      maxTotalBytes: 50 * 1024 * 1024,
      // Pixelbin: each clip 2 to 15 seconds; its description says they may not exceed 15 seconds together.
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    }),
    reference_audio: referenceAudioField(3, {
      // Pixelbin sets no size; 15 MB is the largest audio file we take for any model.
      maxFileBytes: 15 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 3 x 15 MB = 45 MB.
      maxTotalBytes: 45 * 1024 * 1024,
      // Pixelbin's description: each file 2 to 15 seconds.
      minSeconds: 2,
      maxSeconds: 15,
    }),
    resolution: {
      type: "string",
      description: "Resolution of the generated video",
      enum: ["480P", "768P", "2K", "4K"],
      default: "2K",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: ["5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video and references only; a start frame sets its own)",
      enum: ["adaptive", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
