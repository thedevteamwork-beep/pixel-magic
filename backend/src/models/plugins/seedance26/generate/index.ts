import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import { hasReferences, seedanceContent } from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// BytePlus bills the seconds of an input video together with the output's, and charges an input video as at least
// this many seconds (inferred, as Pixelbin did: its price table lists the lowest price for "2-4 seconds input" with a
// 5 second output, and that price is exactly 9 billable seconds at every resolution = 5 output + 4 input; verified only
// for a 5 second output). The input seconds also stop at the schema's 30 second total.
const MIN_BILLABLE_INPUT_VIDEO_SECONDS = 4;
const MAX_BILLABLE_INPUT_VIDEO_SECONDS = 30;

// Runs on BytePlus (dreamina-seedance-2-6).
export const seedance26Generate = defineBytePlusVideoModel({
  plugin: "seedance26",
  operation: "generate",
  schema,
  payload: (input) => ({
    model: "dreamina-seedance-2-6-261215",
    content: seedanceContent(input, { references: true, endFrame: true }),
    resolution: input.resolution,
    // A start frame sets the shape, so BytePlus is told to follow it.
    ratio:
      !hasReferences(input) && input.image ? "adaptive" : input.aspect_ratio,
    duration: Number(input.duration),
    generate_audio: input.audio ?? true,
    watermark: false,
  }),
  // As Pixelbin bills it: a reference video picks the cheaper tier (`video`), and BytePlus bills input plus output seconds, so `duration` carries the sum.
  pricedByReferenceVideoLength: true,
  billing: ({ options, uploads, referenceVideoSeconds }) => {
    const video = (uploads.reference_videos ?? 0) > 0;
    // Rounded up to whole seconds, never under the floor and never over the total the schema allows.
    const inputSeconds = video
      ? Math.max(
          MIN_BILLABLE_INPUT_VIDEO_SECONDS,
          Math.min(
            Math.ceil(referenceVideoSeconds ?? 0),
            MAX_BILLABLE_INPUT_VIDEO_SECONDS,
          ),
        )
      : 0;
    return {
      ...options,
      image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
      output_resolution: String(options.resolution ?? "720p"),
      video,
      duration: Number(options.duration) + inputSeconds,
    };
  },
});
