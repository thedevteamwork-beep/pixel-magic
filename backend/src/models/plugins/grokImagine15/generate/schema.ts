import type { ModelSchema } from "../../../types.js";
import { referenceImagesField } from "../../../videoInputs.js";

// Ported from Pixelbin's grokImagine15_generate transformation schema.
// Pixelbin's image_urls is named reference_images here, like the other video models.
// Reference images cannot render at 1080p; the plugin sends 720p in that case.
export const schema: ModelSchema = {
  info: {
    name: "grokImagine15_generate",
    displayName: "Grok Imagine Video 1.5",
    kind: "video",
    category: ["image-to-video", "text-to-video", "reference-to-video"],
    description:
      "Grok Imagine Video 1.5 generates videos with native audio from text, a starting image, or up to seven reference images.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/grokImagine15.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/grok-icon.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text description of the desired video.",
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
    reference_images: {
      ...referenceImagesField(7, false, {
        // Our own pick (not documented by the provider): 20 MB per image.
        maxFileBytes: 20 * 1024 * 1024,
        // Derived (no documented combined cap): maxItems x maxFileBytes = 7 x 20 MB = 140 MB, capped at 100 MB.
        maxTotalBytes: 100 * 1024 * 1024,
      }),
      description:
        "Reference images, 1 to 7. Refer to them in the prompt as <IMAGE_0>, <IMAGE_1>, and so on. 1080p is not supported with reference images.",
    },
    duration: {
      type: "string",
      description: "Duration of the generated video in seconds.",
      enum: [
        "1",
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
      description:
        "Resolution of the generated video. Reference images support up to 720p.",
      enum: ["480p", "720p", "1080p"],
      default: "720p",
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio for text or reference generation. A start frame sets its own shape.",
      enum: ["16:9", "4:3", "3:2", "1:1", "2:3", "3:4", "9:16"],
      default: "16:9",
    },
  },
  output: {
    description: "The generated video",
    mimeTypes: ["video/mp4"],
  },
  billing: { units: ["duration", "input_images"] },
};
