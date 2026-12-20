import { defineVertexVideoModel } from "../../../vertex/vertexVideoModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's Veo 3 Fast implementation, on Vertex only.
export const veo3FastGenerate = defineVertexVideoModel({
  plugin: "veo3Fast",
  operation: "generate",
  schema,
  modelId: "veo-3.0-fast-generate-001",
  // As Pixelbin bills it: audio and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
