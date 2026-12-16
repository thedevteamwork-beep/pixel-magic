import type { ModelSchema } from "../../../types.js";
import { endImageField, FRAME_TYPES } from "../../../videoInputs.js";

// Ported from Pixelbin's hailuo2_generate transformation schema.
// end_image is sent as fal's end_image_url (image-to-video only).
export const schema: ModelSchema = {
  info: {
    name: "hailuo2_generate",
    displayName: "MiniMax Hailuo 02",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description: "Advanced video generation model with 1080p resolution.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/hailuo2.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/hailuo.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of what you want to generate",
      required: true,
      maxLength: 2500,
    },
    image: {
      type: "image",
      description:
        "Start frame to animate. Leave it out to generate from the prompt alone.",
      required: false,
      maxItems: 1,
      supportedContentTypes: [...FRAME_TYPES],
      limits: {
        // MiniMax docs: under 20 MB (vendor docs; fal is silent).
        maxFileBytes: 20 * 1024 * 1024,
        // MiniMax docs: short side over 300 px, so both sides at least 300.
        minWidth: 300,
        minHeight: 300,
      },
    },
    end_image: endImageField({
      // MiniMax docs: under 20 MB (vendor docs; fal is silent).
      maxFileBytes: 20 * 1024 * 1024,
      // MiniMax docs: short side over 300 px, so both sides at least 300.
      minWidth: 300,
      minHeight: 300,
    }),
    resolution: {
      type: "string",
      description: "Resolution of the generated video",
      enum: ["1080p"],
      default: "1080p",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video",
      enum: ["5"],
      default: "5",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
