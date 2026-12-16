import type { ModelSchema } from "../../../types.js";
import {
  VEO_REFERENCE_RULES,
  endImageField,
  veoReferenceImagesField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's veo31Fast_generate transformation schema.
// end_image switches to fal's first-last-frame-to-video endpoint.
export const schema: ModelSchema = {
  info: {
    name: "veo31Fast_generate",
    displayName: "Google Veo 3.1 Fast",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "Generate videos from a first and last framed using Google's Veo 3.1 Fast.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/veo31Fast.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/google.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of what you want to generate",
      required: true,
      maxLength: 5000,
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["9:16", "16:9"],
      default: "16:9",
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
        // Google documents 20 MB for image-to-video input (Veo 3.1 model page).
        maxFileBytes: 20 * 1024 * 1024,
      },
    },
    end_image: endImageField({
      // Google documents 20 MB for image-to-video input (Veo 3.1 model page).
      maxFileBytes: 20 * 1024 * 1024,
    }),
    reference_images: veoReferenceImagesField({
      // Google documents no per-reference size; we reuse its 20 MB image limit (our own pick).
      maxFileBytes: 20 * 1024 * 1024,
      // Derived (Google documents no combined cap): maxItems x maxFileBytes = 3 x 20 MB.
      maxTotalBytes: 60 * 1024 * 1024,
      // The 300 px floor is our own pick: a tiny image cannot carry a subject's identity (Google publishes no pixel limit for Veo).
      minWidth: 300,
      minHeight: 300,
    }),
    audio: {
      type: "boolean",
      description: "Whether to generate audio for the video or not.",
      default: false,
    },
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["720p", "1080p"],
      default: "720p",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video.",
      enum: ["4", "6", "8"],
      default: "4",
    },
  },
  rules: VEO_REFERENCE_RULES,
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
