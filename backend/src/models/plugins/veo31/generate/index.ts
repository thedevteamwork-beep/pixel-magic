import { defineVertexVeoModel } from "../../../vertexVeoModel.js";
import { schema } from "./schema.js";

// Vertex first, with Fal as a quota fallback.
const BASE = "fal-ai/veo3.1";

export const veo31Generate = defineVertexVeoModel({
  plugin: "veo31",
  operation: "generate",
  schema,
  modelId: "veo-3.1-generate-001",
  falApp: BASE,
  falEndpoint: (input) =>
    input.image && input.end_image
      ? `${BASE}/first-last-frame-to-video`
      : input.image
        ? `${BASE}/image-to-video`
        : BASE,
  // The same facts as veo31Fast: audio, the resolution and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
