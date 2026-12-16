import type { ModelSchema } from "../../../types.js";
import {
  referenceImagesField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's klingo3RefToVideo transformation schema; fields follow
// fal's fal-ai/kling-video/o3/{tier}/reference-to-video input. reference_videos
// is sent as elements: [{ video_url }] (the first one only). Reference images stay
// required (unconfirmed whether fal accepts a video alone). Not ported: a
// start/end frame and multi-prompt shots.
export const schema: ModelSchema = {
  info: {
    name: "klingO3Ref_generate",
    displayName: "Kling O3 Reference",
    kind: "video",
    category: ["reference-to-video"],
    description:
      "Keeps people, products and styles from up to four reference images consistent across a new scene.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/kling.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "The scene to make, referring to the images as @Image1, @Image2…",
      required: true,
      maxLength: 2500,
    },
    reference_images: referenceImagesField(4, true, {
      // fal OpenAPI documents 50 MB; our ceiling for one image is 30 MB, so 30 MB applies (Kling's own 10 MB is secondhand).
      maxFileBytes: 30 * 1024 * 1024,
      // Derived (no documented combined cap): maxItems x maxFileBytes = 4 x 30 MB = 120 MB, capped at 100 MB.
      maxTotalBytes: 100 * 1024 * 1024,
      // fal OpenAPI: at least 300 px.
      minWidth: 300,
      minHeight: 300,
    }),
    reference_videos: referenceVideosField(
      1,
      {
        // Pixelbin sets no size; our ceiling for one clip is 100 MB.
        maxFileBytes: 100 * 1024 * 1024,
        // Pixelbin: at most 8 seconds.
        maxSeconds: 8,
      },
      "@Element",
    ),
    resolution: {
      type: "string",
      description: "Output resolution",
      enum: ["720p", "1080p", "2160p"],
      default: "1080p",
    },
    duration: {
      type: "string",
      description: "Length of the video in seconds",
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
      description: "Shape of the video",
      enum: ["16:9", "9:16", "1:1"],
      default: "16:9",
    },
    audio: {
      type: "boolean",
      description: "Generate synced sound",
      default: false,
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
