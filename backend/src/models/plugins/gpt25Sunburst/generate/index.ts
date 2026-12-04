import { defineFalModel, imageUrls } from "../../../falModel.js";
import { gpt2ImageSize } from "../../gpt2/generate/index.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's gpt25Sunburst plugin. Sizes are worked out as for gpt2.
const APP = "openai/gpt-image-2.5/sunburst";

export const gpt25SunburstGenerate = defineFalModel({
  plugin: "gpt25Sunburst",
  operation: "generate",
  schema,
  // References make it an edit.
  endpoint: (input) =>
    `${APP}/${imageUrls(input.images).length ? "edit" : "text-to-image"}`,
  app: APP,
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      prompt: input.prompt,
      image_size: gpt2ImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      background: input.background,
      quality: input.quality,
      output_format: input.output_format,
      num_images: input.num_images,
      sync_mode: false,
      ...(images.length ? { image_urls: images } : {}),
    };
  },
  output: "images",
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Resolution and quality pick the tier, and each reference image is metered (as gpt2).
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    images: uploadCount,
  }),
});
