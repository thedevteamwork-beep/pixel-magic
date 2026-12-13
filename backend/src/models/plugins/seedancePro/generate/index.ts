import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import { seedanceContent } from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// Runs on BytePlus (seedance-1-0-pro).
export const seedanceProGenerate = defineBytePlusVideoModel({
  plugin: "seedancePro",
  operation: "generate",
  schema,
  payload: (input) => ({
    model: "seedance-1-0-pro-250528",
    content: seedanceContent(input, { references: false, endFrame: true }),
    resolution: input.resolution,
    ratio: input.aspect_ratio,
    duration: Number(input.duration),
    watermark: false,
  }),
  // As Pixelbin bills it: per second, by resolution.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    duration: Number(options.duration),
  }),
});
