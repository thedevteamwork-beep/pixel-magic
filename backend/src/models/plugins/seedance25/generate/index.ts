import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import { hasReferences, seedanceContent } from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// Runs on BytePlus (dreamina-seedance-2-5).
export const seedance25Generate = defineBytePlusVideoModel({
  plugin: "seedance25",
  operation: "generate",
  schema,
  payload: (input) => ({
    model: "dreamina-seedance-2-5-260628",
    content: seedanceContent(input, { references: true, endFrame: true }),
    resolution: input.resolution,
    // A start frame sets the shape, so BytePlus is told to follow it.
    ratio:
      !hasReferences(input) && input.image ? "adaptive" : input.aspect_ratio,
    duration: Number(input.duration),
    generate_audio: input.audio ?? true,
    watermark: false,
  }),
  // As Pixelbin bills it. There is no reference-video input here, so `video` is always false.
  billing: ({ options, uploadCount }) => ({
    ...options,
    image: uploadCount > 0,
    output_resolution: String(options.resolution ?? "720p"),
    video: false,
    duration: Number(options.duration),
  }),
});
