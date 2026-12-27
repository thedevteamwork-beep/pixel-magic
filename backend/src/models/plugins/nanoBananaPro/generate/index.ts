import { defineVertexImageModel } from "../../../vertex/vertexImageModel.js";
import { schema } from "./schema.js";

export const nanoBananaProGenerate = defineVertexImageModel({
  plugin: "nanoBananaPro",
  operation: "generate",
  schema,
  modelId: "gemini-3-pro-image",
  falModelId: "fal-ai/nano-banana-pro",
  maxVertexImages: 14,
  persistOutput: true,
  aspectRatio: (input) =>
    input.aspect_ratio === "auto" ? undefined : String(input.aspect_ratio),
  imageSize: (input) => String(input.output_resolution),
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Priced on output_resolution, an option; the default facts include it.
});
