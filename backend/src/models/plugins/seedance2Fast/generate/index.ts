import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import { seedanceContent } from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// Runs on BytePlus (dreamina-seedance-2-0-fast). Sound is off unless asked for.
export const seedance2FastGenerate = defineBytePlusVideoModel({
  plugin: "seedance2Fast",
  operation: "generate",
  schema,
  payload: (input) => ({
    model: "dreamina-seedance-2-0-fast-260128",
    content: seedanceContent(input, { references: true, endFrame: true }),
    resolution: input.resolution,
    ratio: input.aspect_ratio,
    duration: Number(input.duration),
    generate_audio: input.audio ?? false,
    watermark: false,
  }),
  // Billed like seedance2. There is no reference-video input here, so `video` is always false.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution),
    video: false,
    duration: Number(options.duration),
  }),
});
