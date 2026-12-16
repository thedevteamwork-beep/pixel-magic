import type { ModelSchema } from "../../../types.js";

// Ported from Pixelbin's flux3Img_generate transformation schema.
export const schema: ModelSchema = {
  info: {
    name: "flux3Img_generate",
    displayName: "Flux 3 Image",
    kind: "image",
    category: ["text-to-image", "image-to-image"],
    description:
      "Generate detailed images from text or edit images with up to ten references using Flux 3 Image.",
    bannerImage:
      "https://cdn.pixelbin.io/v2/dummy-cloudname/original/prediction_api_banner_images/flux3Image.png",
    logo: "https://cdn.pixelbin.io/v2/dummy-cloudname/original/__pixelbin_assets/logo/flux.svg",
  },
  input: {
    prompt: {
      type: "string",
      description: "Text prompt for image generation or editing",
      required: true,
      maxLength: 5000,
    },
    images: {
      type: "image",
      description:
        "Reference images to edit or guide the result. Leave them out to generate from the prompt alone.",
      required: false,
      maxItems: 10,
      supportedContentTypes: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
      ],
      limits: {
        // Our own pick (not documented by the provider): 20 MB per image.
        maxFileBytes: 20 * 1024 * 1024,
        // Derived (no documented combined cap): maxItems x maxFileBytes = 10 x 20 MB, capped at 100 MB.
        maxTotalBytes: 100 * 1024 * 1024,
        // fal: at least 256 px on each side (documented). fal downscales above 4 MP, not checked.
        minWidth: 256,
        minHeight: 256,
      },
    },
    aspect_ratio: {
      type: "string",
      description:
        "Aspect ratio of the output; auto preserves the first reference image during editing",
      enum: [
        "auto",
        "21:9",
        "2:1",
        "16:9",
        "3:2",
        "7:5",
        "4:3",
        "5:4",
        "1:1",
        "4:5",
        "3:4",
        "5:7",
        "2:3",
        "9:16",
        "1:2",
      ],
      default: "auto",
    },
    output_resolution: {
      type: "string",
      description: "Resolution tier of the generated or edited image",
      enum: ["768sq", "1k", "2k", "4k"],
      default: "1k",
    },
    output_format: {
      type: "string",
      description: "Format of the generated or edited image",
      enum: ["jpeg", "png"],
      default: "jpeg",
    },
  },
  output: {
    description: "The generated images",
    mimeTypes: ["image/jpeg", "image/png"],
  },
  billing: { units: ["images"] },
};
