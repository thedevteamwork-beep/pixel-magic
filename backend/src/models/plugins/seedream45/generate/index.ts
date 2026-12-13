import { BytePlusError } from "../../../../clients/byteplus.js";
import { imageUrls } from "../../../falModel.js";
import { defineBytePlusImageModel } from "../../../bytePlusModel.js";
import { schema } from "./schema.js";

// Runs on BytePlus. Ported from Pixelbin's seedream45 plugin.
const MODEL = "seedream-4-5-251128";

// The long side of each output resolution.
const LONG_SIDE: Record<string, number> = { "2K": 2560, "4K": 4096 };
const MIN_PIXELS = 2560 * 1440;
const MAX_PIXELS = 4096 * 4096;
const MAX_DIMENSION = 4096;
const MAX_ASPECT_RATIO = 16;

/** BytePlus's own "2K"/"4K" for "auto", else "WxH" for the ratio. */
export function seedream45ImageSize(
  aspectRatio: string,
  outputResolution: string,
): string {
  if (aspectRatio === "auto") return outputResolution === "4K" ? "4K" : "2K";
  const [w, h] = aspectRatio.split(":").map(Number);
  const ratio = w! / h!;
  // 21:9 at 2K is under the minimum pixel count, so it takes the 4K size.
  const resolution =
    outputResolution === "2K" && aspectRatio === "21:9"
      ? "4K"
      : outputResolution;
  const longSide = LONG_SIDE[resolution]!;
  const width = ratio >= 1 ? longSide : Math.round(longSide * ratio);
  const height = ratio >= 1 ? Math.round(longSide / ratio) : longSide;
  if (
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width / height > MAX_ASPECT_RATIO ||
    height / width > MAX_ASPECT_RATIO ||
    width * height < MIN_PIXELS ||
    width * height > MAX_PIXELS
  ) {
    throw new BytePlusError(
      `Image size ${width}x${height} is not supported`,
      false,
    );
  }
  return `${width}x${height}`;
}

export const seedream45Generate = defineBytePlusImageModel({
  plugin: "seedream45",
  operation: "generate",
  schema,
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      model: MODEL,
      prompt: input.prompt,
      ...(images.length ? { image: images } : {}),
      size: seedream45ImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      response_format: "url",
      sequential_image_generation: "disabled",
      watermark: false,
    };
  },
  // The mapping prices one image; one request is made, and paid for, per image.
  countField: "num_images",
  mimeType: () => "image/jpeg",
  // Priced on output_resolution, an option; the default facts include it.
});
