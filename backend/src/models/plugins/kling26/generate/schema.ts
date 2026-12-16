import type { ModelSchema } from "../../../types.js";
import { endImageField, FRAME_TYPES } from "../../../videoInputs.js";

// Ported from Pixelbin's kling26_generate transformation schema.
// Not ported: video and character_orientation (motion control). end_image is sent as end_image_url, and only with audio off.
export const schema: ModelSchema = {
  info: {
    name: "kling26_generate",
    displayName: "Kling 2.6",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description:
      "Kling 2.6 Pro generates text-to-video and image-to-video outputs, with optional synced audio.",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/kling.svg",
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
        // fal OpenAPI documents 50 MB, but Kling's own docs (secondhand) and Pixelbin say 10 MB; the stricter number applies.
        maxFileBytes: 10 * 1024 * 1024,
        // fal OpenAPI: at least 300 px. Pixelbin: at most 3850 px (medium confidence).
        minWidth: 300,
        minHeight: 300,
        maxWidth: 3850,
        maxHeight: 3850,
      },
    },
    end_image: endImageField({
      // fal OpenAPI documents 50 MB, but Kling's own docs (secondhand) and Pixelbin say 10 MB; the stricter number applies.
      maxFileBytes: 10 * 1024 * 1024,
      // fal OpenAPI: at least 300 px. Pixelbin: at most 3850 px (medium confidence).
      minWidth: 300,
      minHeight: 300,
      maxWidth: 3850,
      maxHeight: 3850,
    }),
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds",
      enum: ["5", "10"],
      default: "5",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the generated video (text-to-video only; an image sets its own)",
      enum: ["16:9", "9:16", "1:1"],
      default: "16:9",
    },
    audio: {
      type: "boolean",
      description:
        "Whether to generate audio for the video. An end frame is ignored when audio is on.",
      default: false,
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
