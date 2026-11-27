import type { PublicModel } from "@/lib/api/types";

/** How many reference photos a model takes after the product and the avatar, never below 0. */
export function referenceCap(model: PublicModel, hasAvatar: boolean): number {
  const field = model.input.reference_images;
  const max = field?.type === "image" ? field.maxItems : 0;
  return Math.max(0, max - 1 - (hasAvatar ? 1 : 0));
}

export function referenceLimitMessage(cap: number): string {
  return `This model takes up to ${cap} photos.`;
}

/** A file name without its extension, for naming a product or avatar. */
export function nameFromFile(name: string): string {
  const stem = name.replace(/\.[a-z0-9]{1,5}$/i, "").trim();
  return stem || name.trim();
}
