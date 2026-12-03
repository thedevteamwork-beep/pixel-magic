import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's seedream5 plugin (Seedream 5.0 Lite) (its fal path; Pixelbin tries BytePlus first and falls back to fal).
const BASE = "fal-ai/bytedance/seedream/v5/lite";

// The long side of each output resolution.
const LONG_SIDE: Record<string, number> = { "2K": 2560, "4K": 4096 };

/** fal's own auto size for "auto", else the width and height for the ratio. */
export function seedream5ImageSize(
  aspectRatio: string,
  outputResolution: string,
): string | { width: number; height: number } {
  if (aspectRatio === "auto")
    return outputResolution === "4K" ? "auto_4K" : "auto_2K";
  const [w, h] = aspectRatio.split(":").map(Number);
  const ratio = w! / h!;
  // 21:9 at 2K is under fal's minimum pixel count, so it takes the 4K size.
  const resolution =
    outputResolution === "2K" && aspectRatio === "21:9"
      ? "4K"
      : outputResolution;
  const longSide = LONG_SIDE[resolution]!;
  return ratio >= 1
    ? { width: longSide, height: Math.round(longSide / ratio) }
    : { width: Math.round(longSide * ratio), height: longSide };
}

export const seedream5Generate = defineFalModel({
  plugin: "seedream5",
  operation: "generate",
  schema,
  // References make it an edit.
  endpoint: (input) =>
    `${BASE}/${imageUrls(input.images).length ? "edit" : "text-to-image"}`,
  app: "fal-ai/bytedance",
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      prompt: input.prompt,
      image_size: seedream5ImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      num_images: input.num_images,
      max_images: 1,
      // On, unlike Pixelbin: the safety checker is never turned off here (see fluxSchnell).
      enable_safety_checker: true,
      ...(images.length ? { image_urls: images } : {}),
    };
  },
  output: "images",
  // The mapping prices one image; each extra image costs the same again.
  pricePerImage: { countField: "num_images" },
  // Priced on output_resolution, an option; the default facts include it.
});
