import type { GalleryCategory, GalleryTemplate } from "@/types/marketing";
import { groupGallery } from "./gallery";

/** The hero's five sample ads, left to right: the middle (largest) one is a Commercial. */
const HERO_ORDER: readonly GalleryCategory[] = ["UGC", "TikTok", "Commercial", "UGC", "TikTok"];

/**
 * The hero's sample ads: one per slot of `HERO_ORDER`, each the first variant of a family not used yet. A category
 * with no family left is skipped, so a short list gives fewer samples.
 */
export function heroSamples(templates: readonly GalleryTemplate[]): GalleryTemplate[] {
  const groups = groupGallery(templates);
  const used = new Map<string, number>();
  const samples: GalleryTemplate[] = [];
  for (const category of HERO_ORDER) {
    const families = groups.find((group) => group.category === category)?.families ?? [];
    const next = used.get(category) ?? 0;
    const first = families[next]?.variants[0];
    if (!first) continue;
    used.set(category, next + 1);
    samples.push(first);
  }
  return samples;
}
