import { describe, expect, it } from "vitest";
import { galleryTemplates } from "@/components/marketing/templates";
import type { GalleryTemplate } from "@/types/marketing";
import { groupGallery } from "./gallery";
import { heroSamples } from "./heroSamples";

function template(category: GalleryTemplate["category"], type: string, n: number): GalleryTemplate {
  return {
    type,
    category,
    templateName: type,
    title: `${type} ${n}`,
    description: "",
    videoName: `${type}-${n}.mp4`,
    prompt: "",
    slug: `${type}-${n}`,
    templateKey: `tpl-${type}-${n}`,
    productReference: null,
    imageReference: null,
  };
}

describe("heroSamples", () => {
  const samples = heroSamples(galleryTemplates);

  it("returns 5 templates", () => {
    expect(samples).toHaveLength(5);
  });

  it("takes them in the category order UGC, TikTok, Commercial, UGC, TikTok", () => {
    expect(samples.map((t) => t.category)).toEqual(["UGC", "TikTok", "Commercial", "UGC", "TikTok"]);
  });

  it("never takes two from the same family", () => {
    expect(new Set(samples.map((t) => t.type)).size).toBe(5);
  });

  it("takes the first variant of each family", () => {
    const firsts = groupGallery(galleryTemplates).flatMap((group) => group.families.map((f) => f.variants[0]));
    for (const sample of samples) expect(firsts).toContain(sample);
  });

  it("skips a category with no family left", () => {
    const list = [template("UGC", "a", 1), template("UGC", "a", 2), template("TikTok", "b", 1)];
    expect(heroSamples(list).map((t) => t.templateKey)).toEqual(["tpl-a-1", "tpl-b-1"]);
  });
});
