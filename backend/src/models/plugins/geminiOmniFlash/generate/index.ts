import { defineVertexOmniModel } from "../../../vertex/vertexOmniModel.js";
import { schema } from "./schema.js";

export const geminiOmniFlashGenerate = defineVertexOmniModel({
  plugin: "geminiOmniFlash",
  schema,
  modelId: "gemini-omni-1.2-flash",
});
