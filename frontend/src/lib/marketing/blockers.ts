export const NO_VIDEO_MODELS = "Video ads aren't available right now. Try again in a few minutes.";
export const PRODUCT_FIRST = "Add your product first.";

/**
 * - `unavailable`: there is no video model to make the ad with (offer Retry).
 * - `product`: the product is missing; Generate stays enabled and opens the product picker.
 * - `wait`: something is still running.
 * - `fix`: the user has to change something first.
 */
export type BlockerKind = "unavailable" | "product" | "wait" | "fix";
export type Blocker = { kind: BlockerKind; text: string };

export type BlockerInput = {
  /** A video model that takes reference photos is selected. */
  hasModel: boolean;
  hasProduct: boolean;
  /** A product link is being read into the slot. */
  productLoading?: boolean;
  /** A preset avatar is being copied into the user's uploads. */
  avatarLoading?: boolean;
  adapting?: boolean;
  writing?: boolean;
  /** Another ad is still starting. */
  otherAdStarting?: boolean;
  promptTooLong?: boolean;
};

const wait = (text: string): Blocker => ({ kind: "wait", text });

/** Why Generate (or Recreate) can't run now, the most fundamental reason first; null when it can. */
export function adBlocker(s: BlockerInput): Blocker | null {
  // 1. Without a video model nothing else helps.
  if (!s.hasModel) return { kind: "unavailable", text: NO_VIDEO_MODELS };
  // 2. A product on its way from a link: don't ask for one.
  if (s.productLoading) return wait("Loading your product…");
  // 3. The product is the one blocker a click fixes.
  if (!s.hasProduct) return { kind: "product", text: PRODUCT_FIRST };
  // 4. Work still running, in the order it happens.
  if (s.avatarLoading) return wait("Getting your avatar…");
  if (s.adapting) return wait("Adapting the prompt to your product…");
  if (s.writing) return wait("Writing your ad prompt…");
  if (s.otherAdStarting) return wait("Your last ad is still starting. Try again in a moment.");
  // 5. Something only the user can change.
  if (s.promptTooLong) return { kind: "fix", text: "The prompt is too long for this model." };
  return null;
}
