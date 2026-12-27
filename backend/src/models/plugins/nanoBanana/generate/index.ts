import { defineVertexImageModel } from "../../../vertex/vertexImageModel.js";
import { schema } from "./schema.js";

export const nanoBananaGenerate = defineVertexImageModel({
  plugin: "nanoBanana",
  operation: "generate",
  schema,
  modelId: "gemini-2.5-flash-image",
  falModelId: "fal-ai/nano-banana",
  maxVertexImages: 3,
  persistOutput: false,
  aspectRatio: (input) =>
    input.aspect_ratio === "auto" ? undefined : String(input.aspect_ratio),
  imageSize: () => undefined,
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
});
