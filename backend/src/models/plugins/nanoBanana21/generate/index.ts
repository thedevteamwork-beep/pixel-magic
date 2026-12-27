import { defineVertexImageModel } from "../../../vertex/vertexImageModel.js";
import { schema } from "./schema.js";

export const nanoBanana21Generate = defineVertexImageModel({
  plugin: "nanoBanana21",
  operation: "generate",
  schema,
  modelId: "gemini-nano-banana-2.1",
  falModelId: "google/nano-banana-2.1",
  maxVertexImages: 14,
  persistOutput: true,
  aspectRatio: (input) => String(input.aspect_ratio),
  imageSize: (input) => String(input.output_resolution),
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Priced on output_resolution, an option; the default facts include it.
});
