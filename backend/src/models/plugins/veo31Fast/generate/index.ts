import {
  checkVeoReferences,
  defineVertexVideoModel,
} from "../../../vertexVideoModel.js";
import { schema } from "./schema.js";

export const veo31FastGenerate = defineVertexVideoModel({
  plugin: "veo31Fast",
  operation: "generate",
  schema,
  checkInput: checkVeoReferences,
  modelId: "veo-3.1-fast-generate-001",
  // As Pixelbin bills it: audio, the resolution and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
