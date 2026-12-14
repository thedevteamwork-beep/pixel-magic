import {
  checkVeoReferences,
  defineVertexVideoModel,
} from "../../../vertexVideoModel.js";
import { schema } from "./schema.js";

export const veo31Generate = defineVertexVideoModel({
  plugin: "veo31",
  operation: "generate",
  schema,
  checkInput: checkVeoReferences,
  modelId: "veo-3.1-generate-001",
  // The same facts as veo31Fast: audio, the resolution and the length in seconds.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    audio: Boolean(options.audio),
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
