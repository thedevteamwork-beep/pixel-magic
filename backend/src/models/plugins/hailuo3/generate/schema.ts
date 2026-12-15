import type { ModelSchema } from "../../../types.js";
import {
  endImageField,
  FRAME_TYPES,
  referenceImagesField,
} from "../../../videoInputs.js";

// Ported from Pixelbin's hailuo3_generate transformation schema.
// Not ported: reference videos and audio (image_urls only). end_image is sent as end_image_url.
export const schema: ModelSchema = {
  info: {
    name: "hailuo3_generate",
    displayName: "MiniMax Hailuo H3",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "MiniMax Hailuo H3 generates videos with native stereo audio from text, first and end frames, or reference images.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/hailuo.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "Text description of what you want to generate. With reference images, refer to them as @Image1, @Image2…",
      required: true,
      maxLength: 7000,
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
    reference_images: referenceImagesField(5, false, {
      // Our own pick: 60 MB across all reference images.
      maxTotalBytes: 60 * 1024 * 1024,
    }),
    resolution: {
      type: "string",
      description: "Resolution of the generated video",
      enum: ["480P", "768P", "2K", "4K"],
      default: "2K",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: ["5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video and references only; a start frame sets its own)",
      enum: ["adaptive", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
