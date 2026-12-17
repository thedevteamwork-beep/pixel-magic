import type { ModelSchema } from "../../../types.js";
import {
  endImageField,
  FRAME_TYPES,
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's kling4_generate transformation schema.
// Pixelbin's image_urls is reference_images and video_urls is reference_videos
// (it was `video`, which the studio reads as Motion Control).
export const schema: ModelSchema = {
  info: {
    name: "kling4_generate",
    displayName: "Kling 4.0",
    kind: "video",
    category: ["text-to-video", "image-to-video", "reference-to-video"],
    description:
      "Kling 4.0 generates videos up to 30 seconds from text, a start and end frame, or reference images and clips.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/kling.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "Text description of what you want to generate. With references, refer to them as @Image1, @Video1…",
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
      maxLength: 15000,
    },
    image: {
      type: "image",
      description:
        "Start frame to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [...FRAME_TYPES],
      limits: {
        // fal OpenAPI documents 30 MB per image (high confidence), the same as our ceiling.
        maxFileBytes: 30 * 1024 * 1024,
        // fal OpenAPI: at least 300 px.
        minWidth: 300,
        minHeight: 300,
      },
    },
    end_image: endImageField({
      // fal OpenAPI documents 30 MB per image (high confidence), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // fal OpenAPI: at least 300 px.
      minWidth: 300,
      minHeight: 300,
    }),
    reference_images: referenceImagesField(10, false, {
      // fal OpenAPI documents 30 MB per image (high confidence), the same as our ceiling.
      maxFileBytes: 30 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 10 x 30 MB = 300 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // fal OpenAPI: at least 300 px.
      minWidth: 300,
      minHeight: 300,
    }),
    reference_videos: referenceVideosField(5, {
      // fal OpenAPI documents 300 MB per clip; our ceiling for one clip is 100 MB, so 100 MB applies.
      maxFileBytes: 100 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 5 x 100 MB = 500 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // Kling 4.0 makes videos up to 30 seconds, so a clip and the clips together stay within 30 seconds (fal OpenAPI). Pixelbin sets no minimum.
      maxSeconds: 30,
      maxTotalSeconds: 30,
    }),
    resolution: {
      type: "string",
      description: "Resolution of the generated video",
      enum: ["720p", "1080p"],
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
        "16",
        "17",
        "18",
        "19",
        "20",
        "21",
        "22",
        "23",
        "24",
        "25",
        "26",
        "27",
        "28",
        "29",
        "30",
      ],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video and references only; a start frame sets its own)",
      enum: ["auto", "16:9", "9:16", "1:1", "21:9"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  // A reference video's seconds are billed, so the browser sends them with the estimate.
  billing: { units: ["duration"], estimate: ["referenceVideoSeconds"] },
};
