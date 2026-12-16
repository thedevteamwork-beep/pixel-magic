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
  // As Pixelbin bills it: a reference video makes it cheaper per second (the `video` fact), and BytePlus bills input plus output seconds, so `duration` carries the sum.
  pricedByReferenceVideoLength: true,
  billing: ({ options, uploads, referenceVideoSeconds }) => {
    const video = (uploads.reference_videos ?? 0) > 0;
    return {
      ...options,
      image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
      output_resolution: String(options.resolution),
      video,
      duration:
        Number(options.duration) + (video ? (referenceVideoSeconds ?? 0) : 0),
    };
  },
});
