import type { GalleryTemplate } from "@/types/marketing";

/**
 * The hero's sample ads, left to right (the middle one is the largest). Hand-picked for different faces, products and
 * colours, and never a family's first variant, so they don't repeat the explore grid's first tiles.
 */
export const HERO_SAMPLE_KEYS = [
  "tpl-ugc-02",
  "tpl-hyper-motion-02",
  "tpl-selfie-testimonial-02",
  "tpl-tv-spot-02",
  "tpl-giant-figure-03",
  "tpl-reboxing-02",
  "tpl-this-gadget-saved-me-03",
];

/** The hero's sample ads, in `HERO_SAMPLE_KEYS` order; a key the list doesn't have is skipped. */
export function heroSamples(templates: readonly GalleryTemplate[]): GalleryTemplate[] {
  return HERO_SAMPLE_KEYS.flatMap((key) => templates.find((t) => t.templateKey === key) ?? []);
}
