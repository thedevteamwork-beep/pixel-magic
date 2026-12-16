import type { ModelSchema } from "../../../types.js";
import { referenceAudioField } from "../../../videoInputs.js";

// Ported from Pixelbin's wan25_generate transformation schema.
// Pixelbin's audio_url (background music, sent as audio_url) is reference_audio here.
export const schema: ModelSchema = {
  info: {
    name: "wan25_generate",
    displayName: "Wan 2.5",
    kind: "video",
    category: ["image-to-video", "text-to-video"],
    description: "Wan 2.5 image-to-video model.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/wan25.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/wan.svg",
  },
  input: {
    prompt: {
      type: "string",
      description:
        "The text prompt describing the desired video motion. Max 800 characters.",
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
        // fal documents 10 MB.
        maxFileBytes: 10 * 1024 * 1024,
        // fal: 360 to 2000 px on each side.
        minWidth: 360,
        minHeight: 360,
        maxWidth: 2000,
        maxHeight: 2000,
      },
    },
    reference_audio: referenceAudioField(
      1,
      {
        // Pixelbin sets no size; 15 MB is the largest audio file we take for any model.
        maxFileBytes: 15 * 1024 * 1024,
      },
      "Background music or sound for the video, MP3 or WAV. Optional.",
    ),
    duration: {
      type: "string",
      description: "Duration of the generated video",
      enum: ["5", "10"],
      default: "5",
    },
    resolution: {
      type: "string",
      description: "Resolution of the generated video.",
      enum: ["480p", "720p", "1080p"],
      default: "1080p",
    },
    aspect_ratio: {
      type: "string",
      description: "Aspect ratio of the generated video",
      enum: ["16:9", "9:16", "1:1"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration"] },
};
