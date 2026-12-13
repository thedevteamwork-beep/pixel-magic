import { imageUrls } from "../../../falModel.js";
import { defineBytePlusImageModel } from "../../../bytePlusModel.js";
import { schema } from "./schema.js";

// Runs on BytePlus. Ported from Pixelbin's seedream5Pro plugin.
const MODEL = "dola-seedream-5-0-pro-260628";

// A custom size is bounded by total pixels, not by either side.
const OUTPUT_RESOLUTION_PIXELS: Record<string, number> = {
  "1K": 1024 * 1024,
  "1.5K": 1536 * 1536,
  "2K": 2048 * 2048,
};

/** BytePlus's own "1K"/"2K" for "auto", else "WxH" for the ratio at the resolution's pixel budget. */
export function seedream5ProImageSize(
  aspectRatio: string,
  outputResolution: string,
): string {
  if (aspectRatio === "auto") {
    // There is no auto size for 1.5K; a 1536 square keeps the output inside its pixel budget.
    return outputResolution === "1.5K" ? "1536x1536" : outputResolution;
  }
  const [w, h] = aspectRatio.split(":").map(Number);
  const ratio = w! / h!;
  const totalPixels = OUTPUT_RESOLUTION_PIXELS[outputResolution]!;
  // 1K rounds up to stay above the floor, 1.5K and 2K round down to stay under their budget.
  const round = outputResolution === "1K" ? Math.ceil : Math.floor;
  return `${round(Math.sqrt(totalPixels * ratio))}x${round(Math.sqrt(totalPixels / ratio))}`;
}

export const seedream5ProGenerate = defineBytePlusImageModel({
  plugin: "seedream5Pro",
  operation: "generate",
  schema,
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      model: MODEL,
      prompt: input.prompt,
      ...(images.length ? { image: images } : {}),
      size: seedream5ProImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      response_format: "url",
      watermark: false,
    };
  },
  // The mapping prices one image; one request is made, and paid for, per image.
  countField: "num_images",
  mimeType: () => "image/jpeg",
  // Priced on output_resolution, an option; the default facts include it.
});
