import { ArrowUpRight, Volume2, VolumeX } from "lucide-react";
import type { ExploreItem } from "@/lib/marketing/explore";
import { galleryVideoUrl } from "@/lib/marketing/gallery";
import { IconButton } from "@/ui/IconButton";
import { Media } from "@/ui/Media";
import styles from "./main.module.css";

type TemplateTileProps = {
  item: ExploreItem;
  /** The tile's shape (width / height); the video covers it. */
  ratio: number;
  /** Whether this tile's video plays with sound. Only one tile at a time does. */
  soundOn: boolean;
  onToggleSound: () => void;
  onOpen: () => void;
};

/**
 * One template in the masonry: its preview (silent until the user turns sound on), its category, and (on hover or
 * focus) its title and "Recreate". The sound button sits beside the tile's own button, not inside it.
 */
export function TemplateTile({ item, ratio, soundOn, onToggleSound, onOpen }: TemplateTileProps) {
  const { template, title, variant } = item;
  return (
    <div className={styles.tileBox} style={{ aspectRatio: ratio }}>
      <button
        type="button"
        className={styles.tile}
        aria-label={`Recreate ${title} ${variant}, ${template.category}`}
        onClick={onOpen}
      >
        <Media
          media={{ kind: "video", src: galleryVideoUrl(template), alt: "" }}
          fill
          unloadWhenFar
          stillFrame
          muted={!soundOn}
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
      <IconButton
        variant="glass"
        size="sm"
        className={styles.tileSound}
        label={soundOn ? `Mute ${title} ${variant}` : `Turn on sound for ${title} ${variant}`}
        pressed={soundOn}
        onClick={onToggleSound}
      >
        {soundOn ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
      </IconButton>
    </div>
  );
}
