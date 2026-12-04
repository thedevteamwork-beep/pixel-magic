import { defineFalModel, imageUrls } from "../../../falModel.js";
import { schema } from "./schema.js";

// Ported from Pixelbin's seedream55 plugin (its fal path; Pixelbin tries BytePlus first and falls back to fal).
// Seedream 5.5 lives under the bare `bytedance` namespace, not `fal-ai/bytedance`.
const BASE = "bytedance/seedream/v5.5";

// The long side of each output resolution.
const LONG_SIDE: Record<string, number> = {
  "1K": 1280,
  "1.5K": 1536,
  "2K": 2048,
};
// fal's smallest output, in pixels.
const MIN_PIXELS = 1280 * 720;

/** fal's own auto size for "auto", else the width and height for the ratio. */
export function seedream55ImageSize(
  aspectRatio: string,
  outputResolution: string,
): string | { width: number; height: number } {
  if (aspectRatio === "auto") return `auto_${outputResolution}`;
  const [w, h] = aspectRatio.split(":").map(Number);
  const ratio = w! / h!;
  // A wide or tall ratio at a small resolution would fall under the minimum, so its long side grows to reach it.
  const minimumLongSide = Math.sqrt(
    MIN_PIXELS * (ratio >= 1 ? ratio : 1 / ratio),
  );
  const longSide = Math.max(LONG_SIDE[outputResolution]!, minimumLongSide);
  // Rounded up, so the size never lands just under the minimum.
  return ratio >= 1
    ? { width: Math.ceil(longSide), height: Math.ceil(longSide / ratio) }
    : { width: Math.ceil(longSide * ratio), height: Math.ceil(longSide) };
}

export const seedream55Generate = defineFalModel({
  plugin: "seedream55",
  operation: "generate",
  schema,
  // References make it an edit.
  endpoint: (input) =>
    `${BASE}/${imageUrls(input.images).length ? "edit" : "text-to-image"}`,
  app: "bytedance/seedream",
  payload: (input) => {
    const images = imageUrls(input.images);
    return {
      prompt: input.prompt,
      image_size: seedream55ImageSize(
        input.aspect_ratio as string,
        input.output_resolution as string,
      ),
      background: input.background,
      output_format: input.output_format,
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
