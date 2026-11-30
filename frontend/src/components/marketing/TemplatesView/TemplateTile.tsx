import { ArrowUpRight } from "lucide-react";
import type { ExploreItem } from "@/lib/marketing/explore";
import { galleryVideoUrl } from "@/lib/marketing/gallery";
import { Media } from "@/ui/Media";
import styles from "./main.module.css";

type TemplateTileProps = {
  item: ExploreItem;
  /** The tile's shape (width / height); the video covers it. */
  ratio: number;
  onOpen: () => void;
};

/** One template in the masonry: its muted preview, its category, and (on hover or focus) its title and "Recreate". */
export function TemplateTile({ item, ratio, onOpen }: TemplateTileProps) {
  const { template, title, variant } = item;
  return (
    <button
      type="button"
      className={styles.tile}
      style={{ aspectRatio: ratio }}
      aria-label={`Recreate ${title} ${variant}, ${template.category}`}
      onClick={onOpen}
    >
      <Media
        media={{ kind: "video", src: galleryVideoUrl(template), alt: "" }}
        fill
        sizes="(max-width: 600px) 50vw, 25vw"
        className={styles.tileMedia}
      />
      <span className={styles.tileShade} aria-hidden="true" />
      <span className={styles.tileTag} aria-hidden="true">
        {template.category}
      </span>
      <span className={styles.tileTitle} aria-hidden="true">
        {title}
      </span>
      <span className={styles.tileAction} aria-hidden="true">
        Recreate <ArrowUpRight size={12} />
      </span>
    </button>
  );
}
