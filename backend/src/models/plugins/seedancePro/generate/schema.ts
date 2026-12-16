import type { ModelSchema } from "../../../types.js";
import {
  endImageField,
  BYTEDANCE_REFERENCE_PIXELS,
} from "../../../videoInputs.js";

// Ported from Pixelbin's seedancePro_generate transformation schema.
// end_image is sent as end_image_url.
export const schema: ModelSchema = {
  info: {
    name: "seedancePro_generate",
    displayName: "Seedance 1.0 Pro",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Seedance 1.0 Pro, a high quality video generation model developed by Bytedance.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/seedancePro.png",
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
    resolution: {
      type: "string",
      description:
        "Video resolution - 480p for faster generation, 720p for balance, 1080p for higher quality.",
      enum: ["480p", "720p", "1080p"],
      default: "1080p",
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
      enum: ["2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
      default: "5",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
