import type { ModelSchema } from "../../../types.js";
import {
  referenceAudioField,
  referenceVideosField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's wan26_generate transformation schema.
// reference_videos (Pixelbin's video_urls) make it reference-to-video; reference_audio is its audio_url.
export const schema: ModelSchema = {
  info: {
    name: "wan26_generate",
    displayName: "Wan 2.6",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "Wan 2.6 generates videos from text, a starting image, or up to three reference videos with native audio and character consistency.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/wan26.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/wan.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "The text prompt describing the desired video. Max 1500 characters.",
      required: true,
      maxLength: 1500,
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
        // fal documents 25 MB (also Pixelbin).
        maxFileBytes: 25 * 1024 * 1024,
        // fal schema: 240 to 7680 px (also Pixelbin). The fal About text says 360 to 2000 and contradicts the schema; we use the schema value.
        minWidth: 240,
        minHeight: 240,
        maxWidth: 7680,
        maxHeight: 7680,
      },
    },
    reference_videos: referenceVideosField(3, {
      // Pixelbin documents 30 MB per clip.
      maxFileBytes: 30 * 1024 * 1024,
      // Pixelbin documents 50 MB for all clips together.
      maxTotalBytes: 50 * 1024 * 1024,
      // Pixelbin: each clip 2 to 30 seconds; its description says 2 to 30 seconds combined.
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    }),
    reference_audio: {
      ...referenceAudioField(
        1,
        {
          // Pixelbin sets no size; 15 MB is the largest audio file we take for any model.
          maxFileBytes: 15 * 1024 * 1024,
        },
        "Background music or sound for the video, MP3 or WAV. Optional. Not used with reference videos.",
      ),
      // Reference-to-video sends no audio: the studio hides this field then.
      visible: { "!==": [{ var: "category" }, "reference-to-video"] },
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds.",
      enum: ["5", "10", "15"],
      default: "5",
    },
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["720p", "1080p"],
      default: "1080p",
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video.",
      enum: ["16:9", "9:16", "1:1", "4:3", "3:4"],
      default: "16:9",
    },
  },
  rules: [
    {
      when: {
        and: [
          { ">": [{ var: "reference_videos" }, 0] },
          { "!": { in: [{ var: "duration" }, ["5", "10"]] } },
        ],
      },
      message:
        "Reference videos need a 5 or 10 second video. Choose 5 or 10 seconds, or remove the reference videos.",
    },
    {
      when: {
        and: [
          { ">": [{ var: "reference_videos" }, 0] },
          { ">": [{ var: "reference_audio" }, 0] },
        ],
      },
      message:
        "Reference audio can't be used with reference videos. Remove one or the other.",
    },
  ],
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
