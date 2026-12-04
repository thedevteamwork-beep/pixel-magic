import type { GalleryTemplate } from "@/types/marketing";
import { groupGallery, type GalleryFamily } from "./gallery";

/** One tile of the explore grid: the template, its family's title and which of the family's variants it is (from 1). */
export type ExploreItem = { template: GalleryTemplate; title: string; variant: number };

/** Families of each category taking turns: the first of each category, then the second of each, and so on. */
function takeTurns(lists: GalleryFamily[][]): GalleryFamily[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  const order: GalleryFamily[] = [];
  for (let i = 0; i < longest; i += 1) {
    for (const list of lists) if (list[i]) order.push(list[i]);
  }
  return order;
}

/**
 * The explore grid's tiles for a category ("All" for every one): every family's first variant, then every second, then
 * every third, so a family's variants sit apart. With all categories, the categories take turns.
 */
export function exploreOrder(templates: readonly GalleryTemplate[], category: string): ExploreItem[] {
  const groups = groupGallery(templates).filter((group) => category === "All" || group.category === category);
  const families = takeTurns(groups.map((group) => group.families));
  const rounds = Math.max(0, ...families.map((family) => family.variants.length));
  const items: ExploreItem[] = [];
  for (let i = 0; i < rounds; i += 1) {
    for (const family of families) {
      const template = family.variants[i];
      if (template) items.push({ template, title: family.title, variant: i + 1 });
    }
  }
  return items;
}

/** Splits items into `count` columns, each item going to the shortest column so far (`heights` are relative). */
export function masonryColumns<T>(items: readonly T[], heights: readonly number[], count: number): T[][] {
  const columns = Array.from({ length: Math.max(1, count) }, () => ({ items: [] as T[], height: 0 }));
  items.forEach((item, index) => {
    const shortest = columns.reduce((best, column) => (column.height < best.height ? column : best));
    shortest.items.push(item);
    shortest.height += heights[index] ?? 1;
  });
  return columns.map((column) => column.items);
}
