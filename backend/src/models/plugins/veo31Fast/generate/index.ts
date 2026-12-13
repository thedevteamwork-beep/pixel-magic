import { defineVertexVeoModel } from "../../../vertexVeoModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's Vertex-first Veo 3.1 Fast implementation.
const BASE = "fal-ai/veo3.1/fast";

export const veo31FastGenerate = defineVertexVeoModel({
  plugin: "veo31Fast",
  operation: "generate",
  schema,
  modelId: "veo-3.1-fast-generate-001",
  falApp: "fal-ai/veo3.1",
  falEndpoint: (input) =>
    input.image && input.end_image
      ? `${BASE}/first-last-frame-to-video`
      : input.image
        ? `${BASE}/image-to-video`
        : BASE,
  // As Pixelbin bills it: audio, the resolution and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
