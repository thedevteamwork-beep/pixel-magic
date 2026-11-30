import {
  Camera,
  Feather,
  Flame,
  LayoutGrid,
  Music2,
  Smartphone,
  Sparkles,
  Tv,
  UserRound,
  type LucideIcon,
} from "lucide-react";

/** The longest notes the prompt box takes; a `marketing-ad` project keeps up to this many characters. */
export const NOTES_LIMIT = 5000;

/** The notes counter shows once the notes are this close to the limit. */
export const NOTES_COUNTER_FROM = 100;

/** After a product or avatar change, the template's recipe is adapted once the user pauses this long. */
export const ADAPT_DELAY_MS = 600;

/** How long a sample "adapt" takes, so the busy state can be seen without calling the backend. */
export const SAMPLE_ADAPT_MS = 800;

/** The longest edit the Recreate modal takes; it goes on a new line under the template's prompt. */
export const RECREATE_EDIT_LIMIT = 1000;

/** How many other templates of the same category the Recreate modal suggests. */
export const EXPLORE_MORE_COUNT = 8;

/** The explore grid's tile shapes (width / height), taken in turn so the masonry columns stagger. */
export const TEMPLATE_TILE_RATIOS = [3 / 4, 9 / 16, 4 / 5, 2 / 3, 4 / 5, 9 / 16, 3 / 4, 2 / 3] as const;

/** The icon beside each category, in the explore chips and the Choose style modal. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  All: LayoutGrid,
  Mine: UserRound,
  UGC: Smartphone,
  TikTok: Music2,
  Commercial: Tv,
  Stunt: Flame,
  Subtle: Feather,
  Realistic: Camera,
  Unrealistic: Sparkles,
};

/** A neutral grey square for a photo whose link isn't known (a restored ad), so its slot still shows as filled. */
export const NEUTRAL_THUMB =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23444'/%3E%3C/svg%3E";
