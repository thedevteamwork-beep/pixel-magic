import { defineVertexVideoModel } from "../../../vertex/vertexVideoModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's Veo 2 implementation, on Vertex only. Veo 2 has no audio or resolution option.
export const veo2Generate = defineVertexVideoModel({
  plugin: "veo2",
  operation: "generate",
  schema,
  modelId: "veo-2.0-generate-001",
  // As Pixelbin bills it: the length in seconds, at one flat rate.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    duration: Number(options.duration),
  }),
});
