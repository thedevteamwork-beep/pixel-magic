import type { ModelSchema } from "../../../types.js";
import { endImageField } from "../../../videoInputs.js";

// Ported from Pixelbin's flux3_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "flux3_generate",
    displayName: "Flux 3",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Flux 3 generates videos from text, a starting image, or a pair of first and last frames with native audio.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/flux3.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/flux.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "The text prompt describing the video to generate.",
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
        // Our own pick (not documented by the provider): 20 MB per image.
        maxFileBytes: 20 * 1024 * 1024,
      },
    },
    end_image: endImageField({
      // Our own pick (not documented by the provider): 20 MB per image.
      maxFileBytes: 20 * 1024 * 1024,
    }),
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video. Auto lets the model choose.",
      enum: ["auto", "21:9", "2:1", "16:9", "4:3", "1:1", "3:4", "9:16"],
      default: "auto",
    },
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["720p", "1080p"],
      default: "720p",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds.",
      enum: [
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
      ],
      default: "5",
    },
    audio: {
      type: "boolean",
      description: "Whether to generate audio for the video.",
      default: true,
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
