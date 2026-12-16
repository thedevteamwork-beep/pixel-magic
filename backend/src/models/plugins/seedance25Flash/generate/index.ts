import { defineBytePlusVideoModel } from "../../../bytePlusModel.js";
import { hasReferences, seedanceContent } from "../../../bytePlusContent.js";
import { schema } from "./schema.js";

// Runs on BytePlus (dreamina-seedance-2-5-flash).
export const seedance25FlashGenerate = defineBytePlusVideoModel({
  plugin: "seedance25Flash",
  operation: "generate",
  schema,
  payload: (input) => {
    // Reference audio alone counts as a reference here.
    const references = hasReferences(input, { audioAlone: true });
    return {
      model: "dreamina-seedance-2-5-flash-261115",
      content: seedanceContent(input, {
        references: true,
        endFrame: true,
        audioAlone: true,
      }),
      resolution: input.resolution,
      // Only text-to-video takes the requested shape; with an image or references BytePlus follows the media.
      ratio: references || input.image ? "adaptive" : input.aspect_ratio,
      duration: Number(input.duration),
      generate_audio: input.audio ?? true,
      watermark: false,
      // Without this, BytePlus may infer edit or extend from the prompt, and edit needs duration -1.
      ...(references ? { omni_reference_task_type: "reference" } : {}),
    };
  },
  // Billed like seedance25: a reference video makes it cheaper per second, and its seconds are billed too (`video_seconds`).
  billing: ({ options, uploads }) => ({
    ...options,
    image: (uploads.image ?? 0) + (uploads.reference_images ?? 0) > 0,
    output_resolution: String(options.resolution ?? "720p"),
    video: (uploads.reference_videos ?? 0) > 0,
    duration: Number(options.duration),
  }),
});
