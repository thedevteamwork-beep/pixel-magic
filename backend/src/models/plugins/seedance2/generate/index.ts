import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import {
  checkSeedanceAudio,
  seedanceContent,
} from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// Runs on BytePlus (dreamina-seedance-2-0).
export const seedance2Generate = defineBytePlusVideoModel({
  plugin: "seedance2",
  operation: "generate",
  schema,
  payload: (input) => ({
    model: "dreamina-seedance-2-0-260128",
    content: seedanceContent(input, { references: true, endFrame: true }),
    resolution: input.resolution,
    ratio: input.aspect_ratio,
    duration: Number(input.duration),
    generate_audio: input.audio ?? true,
    watermark: false,
  }),
  // Reference audio needs a reference image or video.
  checkInput: checkSeedanceAudio,
  // As Pixelbin bills it: a reference video makes it cheaper per second, and BytePlus bills the video's seconds too (the `video_seconds` unit).
  billing: ({ options, uploads }) => ({
    ...options,
    image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
    output_resolution: String(options.resolution),
    video: (uploads.reference_videos ?? 0) > 0,
    duration: Number(options.duration),
  }),
});
