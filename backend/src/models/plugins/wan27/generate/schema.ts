import type { ModelSchema } from "../../../types.js";
import { endImageField } from "../../../videoInputs.js";

// Ported from Pixelbin's wan27_generate transformation schema.
// Not ported (one upload field per model, or no fixed range): audio_url.
export const schema: ModelSchema = {
  info: {
    name: "wan27_generate",
    displayName: "Wan 2.7",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Wan 2.7: Next-generation video generation by Alibaba with native audio, start/end frames, and custom seed support.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/wan27.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/wan.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "The text prompt describing the desired video. Max 5000 characters.",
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
        // fal documents 20 MB.
        maxFileBytes: 20 * 1024 * 1024,
      },
    },
    end_image: endImageField({
      // fal documents 20 MB.
      maxFileBytes: 20 * 1024 * 1024,
    }),
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: [
        "2",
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
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["720p", "1080p"],
      default: "1080p",
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["16:9", "9:16", "1:1", "4:3", "3:4"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
