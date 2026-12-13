import { BytePlusError } from "../../../../clients/byteplus.js";
import { imageUrls } from "../../../falModel.js";
import { defineBytePlusImageModel } from "../../../bytePlusModel.js";
import { schema } from "./schema.js";

// Runs on BytePlus. Ported from Pixelbin's seedream55 plugin.
const MODEL = "dola-seedream-5-5-261028";

// The long side of each output resolution.
const LONG_SIDE: Record<string, number> = {
  "1K": 1280,
  "1.5K": 1536,
  "2K": 2048,
};
const MIN_PIXELS = 1280 * 720;
const MAX_PIXELS = 2048 * 2048 * 1.1025;
const MAX_ASPECT_RATIO = 16;

/** BytePlus's own "1K"/"1.5K"/"2K" for "auto", else "WxH" for the ratio. */
export function seedream55ImageSize(
  aspectRatio: string,
  outputResolution: string,
): string {
  if (aspectRatio === "auto") return outputResolution;
  const [w, h] = aspectRatio.split(":").map(Number);
  const ratio = w! / h!;
  // A wide or tall ratio at a small resolution would fall under the minimum, so its long side grows to reach it.
  const minimumLongSide = Math.sqrt(
    MIN_PIXELS * (ratio >= 1 ? ratio : 1 / ratio),
  );
  const longSide = Math.max(LONG_SIDE[outputResolution]!, minimumLongSide);
  // Rounded up, so the size never lands just under the minimum.
  const width = ratio >= 1 ? Math.ceil(longSide) : Math.ceil(longSide * ratio);
  const height = ratio >= 1 ? Math.ceil(longSide / ratio) : Math.ceil(longSide);
  if (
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

export const seedream55Generate = defineBytePlusImageModel({
  plugin: "seedream55",
  operation: "generate",
  schema,
  payload: (input) => {
    const images = imageUrls(input.images);
    if (input.background === "transparent" && input.output_format !== "png") {
      throw new BytePlusError(
        "Transparent backgrounds require PNG output",
        false,
      );
    }
    return {
      model: MODEL,
      prompt: input.prompt,
      ...(images.length ? { image: images } : {}),
      size: seedream55ImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      background: input.background,
      output_format: input.output_format,
      response_format: "url",
      watermark: false,
    };
  },
  // The mapping prices one image; one request is made, and paid for, per image.
  countField: "num_images",
  mimeType: (input) =>
    input.output_format === "jpeg" ? "image/jpeg" : "image/png",
  // Priced on output_resolution, an option; the default facts include it.
});
