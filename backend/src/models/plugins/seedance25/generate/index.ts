import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import {
  checkSeedanceAudio,
  hasReferences,
  seedanceContent,
} from "../../../bytePlusContent.js";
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
  // Reference audio needs a reference image or video.
  checkInput: checkSeedanceAudio,
  // As Pixelbin bills it: a reference video picks the cheaper tier (`video`), and BytePlus bills input plus output seconds, so `duration` carries the sum.
  pricedByReferenceVideoLength: true,
  billing: ({ options, uploads, referenceVideoSeconds }) => {
    const video = (uploads.reference_videos ?? 0) > 0;
    return {
      ...options,
      image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
      output_resolution: String(options.resolution ?? "720p"),
      video,
      duration:
        Number(options.duration) + (video ? (referenceVideoSeconds ?? 0) : 0),
    };
  },
});
