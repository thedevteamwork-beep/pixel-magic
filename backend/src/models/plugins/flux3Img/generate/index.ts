import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's flux3Img plugin.
const APP = "blackforestlabs/flux-3";

export const flux3ImgGenerate = defineFalModel({
  plugin: "flux3Img",
  operation: "generate",
  schema,
  // References make it an edit.
  endpoint: (input) =>
    `${APP}/${imageUrls(input.images).length ? "edit-image" : "text-to-image"}`,
  app: APP,
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      prompt: input.prompt,
      aspect_ratio: input.aspect_ratio,
      resolution: input.output_resolution,
      output_format: input.output_format,
      sync_mode: false,
      version: "latest",
      ...(images.length ? { image_urls: images } : {}),
    };
  },
  output: "images",
  // Priced on output_resolution, an option; the default facts include it.
});
