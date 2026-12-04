import { describe, expect, it } from "vitest";
import { galleryTemplates } from "@/components/marketing/templates";
import { exploreOrder, masonryColumns } from "./explore";

describe("exploreOrder", () => {
  it("lists every template once with All", () => {
    const items = exploreOrder(galleryTemplates, "All");
    expect(items).toHaveLength(75);
    expect(new Set(items.map((item) => item.template.templateKey)).size).toBe(75);
  });

  it("keeps only the chosen category", () => {
    const items = exploreOrder(galleryTemplates, "TikTok");
    expect(items.length).toBe(galleryTemplates.filter((t) => t.category === "TikTok").length);
    expect(items.every((item) => item.template.category === "TikTok")).toBe(true);
  });

  it("puts every family's first variant before any second one", () => {
    const items = exploreOrder(galleryTemplates, "All");
    const firstSecond = items.findIndex((item) => item.variant === 2);
    expect(items.slice(0, firstSecond).every((item) => item.variant === 1)).toBe(true);
    expect(items.slice(firstSecond).some((item) => item.variant === 1)).toBe(false);
  });

  it("lets the categories take turns", () => {
    const items = exploreOrder(galleryTemplates, "All");
    expect(items.slice(0, 3).map((item) => item.template.category)).toEqual(["UGC", "TikTok", "Commercial"]);
  });

  it("names each tile after its family", () => {
    const [first] = exploreOrder(galleryTemplates, "UGC");
    expect(first.title).toBe(first.template.templateName);
  });
});

describe("masonryColumns", () => {
  it("adds each item to the shortest column", () => {
    const columns = masonryColumns(["a", "b", "c", "d"], [2, 1, 1, 1], 2);
    expect(columns).toEqual([
      ["a", "d"],
      ["b", "c"],
    ]);
  });

  it("gives one column per count even with fewer items", () => {
    expect(masonryColumns(["a"], [1], 3)).toEqual([["a"], [], []]);
  });
});
