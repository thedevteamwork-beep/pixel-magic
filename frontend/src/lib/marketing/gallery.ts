import {
  GALLERY_CATEGORIES,
  TEMPLATE_GALLERY_ASSET_BASE_URL,
  adFormats,
  galleryTemplates,
} from "@/components/marketing/templates";
import type { AdFormat, GalleryTemplate } from "@/types/marketing";

export type GalleryFamily = { type: string; title: string; variants: GalleryTemplate[] };
export type GalleryGroup = { category: string; families: GalleryFamily[] };

export function galleryAssetUrl(name: string | null | undefined): string {
  return name ? `${TEMPLATE_GALLERY_ASSET_BASE_URL}/${name}` : "";
}

export function galleryVideoUrl(t: GalleryTemplate): string {
  return galleryAssetUrl(t.videoName);
}

export function galleryProductUrl(t: GalleryTemplate): string {
  return galleryAssetUrl(t.productReference);
}

export function galleryCharacterUrl(t: GalleryTemplate): string {
  return galleryAssetUrl(t.imageReference);
}

// Groups by category (UGC, TikTok, Commercial first, any other category after), then by type.
export function groupGallery(list: readonly GalleryTemplate[]): GalleryGroup[] {
  const byCategory = new Map<string, Map<string, GalleryFamily>>();

  for (const template of list) {
    const families = byCategory.get(template.category) ?? new Map<string, GalleryFamily>();
    byCategory.set(template.category, families);
    const family = families.get(template.type) ?? {
      type: template.type,
      title: template.templateName || template.title,
      variants: [],
    };
    families.set(template.type, family);
    family.variants.push(template);
  }

  const known: string[] = [...GALLERY_CATEGORIES];
  const categories = [
    ...known.filter((category) => byCategory.has(category)),
    ...[...byCategory.keys()].filter((category) => !known.includes(category)),
  ];

  return categories.map((category) => ({ category, families: [...byCategory.get(category)!.values()] }));
}

export function findGalleryTemplate(keyOrSlug: string): GalleryTemplate | undefined {
  return galleryTemplates.find((t) => t.templateKey === keyOrSlug || t.slug === keyOrSlug);
}

export function formatForType(type: string): AdFormat | undefined {
  return adFormats.find((f) => f.type === type);
}
