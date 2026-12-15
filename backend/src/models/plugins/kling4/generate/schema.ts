import type { ModelSchema } from "../../../types.js";
import {
  CLIP_TYPES,
  endImageField,
  FRAME_TYPES,
  referenceImagesField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's kling4_generate transformation schema.
// Pixelbin's image_urls is reference_images and video_urls is video.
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
    },
    end_image: endImageField(),
    reference_images: referenceImagesField(10, false, {
      // Our own pick: 60 MB across all reference images.
      maxTotalBytes: 60 * 1024 * 1024,
    }),
    video: {
      type: "video",
      description:
        "Clips to use as references for people, motion or style: up to 5, MP4 or MOV.",
      required: false,
      maxItems: 5,
      supportedContentTypes: [...CLIP_TYPES],
      limits: {
        // Kling 4.0 makes videos up to 30 seconds, so a clip and the clips together stay within 30 seconds.
        maxSeconds: 30,
        maxTotalSeconds: 30,
        // Our own pick: 200 MB across all clips.
        maxTotalBytes: 200 * 1024 * 1024,
      },
    },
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
  billing: { units: ["duration"] },
};
