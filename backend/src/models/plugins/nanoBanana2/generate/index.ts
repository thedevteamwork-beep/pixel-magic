import { defineVertexImageModel } from "../../../vertex/vertexImageModel.js";
import { schema } from "./schema.js";

export const nanoBanana2Generate = defineVertexImageModel({
  plugin: "nanoBanana2",
  operation: "generate",
  schema,
  modelId: "gemini-3.1-flash-image",
  falModelId: "fal-ai/nano-banana-2",
  maxVertexImages: 14,
  persistOutput: true,
  aspectRatio: (input) => String(input.aspect_ratio),
  imageSize: (input) => String(input.output_resolution),
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Priced on output_resolution, an option; the default facts include it.
});
