import { describe, expect, it } from "vitest";
import { galleryTemplates } from "@/components/marketing/templates";
import type { GalleryTemplate } from "@/types/marketing";
import { groupGallery } from "./gallery";
import { HERO_SAMPLE_KEYS, heroSamples } from "./heroSamples";

describe("heroSamples", () => {
  const samples = heroSamples(galleryTemplates);

  it("returns the seven hand-picked templates, in their order", () => {
    expect(samples).toHaveLength(7);
    expect(samples.map((t) => t.templateKey)).toEqual(HERO_SAMPLE_KEYS);
  });

  it("never takes two from the same family", () => {
    expect(new Set(samples.map((t) => t.type)).size).toBe(7);
  });

  it("mixes every category", () => {
    expect(new Set(samples.map((t) => t.category))).toEqual(new Set(["UGC", "TikTok", "Commercial"]));
  });

  it("doesn't repeat the explore grid's first tiles (every family's first variant)", () => {
    const firsts = groupGallery(galleryTemplates).flatMap((group) => group.families.map((f) => f.variants[0]));
    for (const sample of samples) expect(firsts).not.toContain(sample);
  });

  it("skips a key the list doesn't have", () => {
    const list: GalleryTemplate[] = galleryTemplates.filter((t) => t.templateKey !== HERO_SAMPLE_KEYS[0]);
    expect(heroSamples(list).map((t) => t.templateKey)).toEqual(HERO_SAMPLE_KEYS.slice(1));
  });
});
