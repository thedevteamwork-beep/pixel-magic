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

/** Tells the latest of several slow requests for one slot: only the newest may fill it. */
export function createLatest() {
  let current = 0;
  return {
    /** Starts a request, and makes every earlier one stale. */
    start: () => (current += 1),
    /** Makes every request so far stale, when something else fills the slot. */
    cancel: () => void (current += 1),
    isCurrent: (token: number) => token === current,
  };
}
