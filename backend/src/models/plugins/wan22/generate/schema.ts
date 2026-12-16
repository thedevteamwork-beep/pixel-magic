import type { ModelSchema } from "../../../types.js";
import { endImageField } from "../../../videoInputs.js";

// Ported from Pixelbin's wan22_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "wan22_generate",
    displayName: "Wan 2.2",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description: "It is designed for top-tier image-to-video generation.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/wan22.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/wan.svg",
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
        "Start frame to animate. If it does not match the aspect ratio, it is resized and centre cropped. Leave it out to generate from the prompt alone.",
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
    resolution: {
      type: "string",
      description: "Resolution of the generated video (480p, 580p, or 720p).",
      enum: ["480p", "580p", "720p"],
      default: "720p",
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["16:9", "9:16", "1:1"],
      default: "16:9",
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
