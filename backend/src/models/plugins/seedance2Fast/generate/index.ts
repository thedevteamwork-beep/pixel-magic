import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import {
  checkSeedanceAudio,
  seedanceContent,
} from "../../../bytePlusContent.js";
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
  // Reference audio needs a reference image or video.
  checkInput: checkSeedanceAudio,
  // Billed like seedance2: a reference video picks the cheaper tier (`video`), and `duration` carries input plus output seconds.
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
