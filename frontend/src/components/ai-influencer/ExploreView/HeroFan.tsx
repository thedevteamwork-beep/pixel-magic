import { Media, type MediaAsset } from "@/ui/Media";
import styles from "./main.module.css";

/** One fanned card: its picture or muted video, and an optional small label over it. */
export type HeroFanItem = { key: string; media: MediaAsset; label?: string };

type HeroFanProps = {
  /** Five reads best: the middle one is the tallest. */
  items: readonly HeroFanItem[];
  /** Sizes of the caller's own for the row and its cards. */
  className?: string;
};

/** Overlapping cards, tallest in the middle. Decorative only. */
export function HeroFan({ items, className }: HeroFanProps) {
  const middle = Math.floor(items.length / 2);
  return (
    <ul className={[styles.fan, className].filter(Boolean).join(" ")} aria-hidden="true">
      {items.map((item, index) => (
        <li key={item.key} data-distance={Math.abs(index - middle)}>
          <Media media={item.media} fill sizes="240px" imageProps={{ preload: index === middle }} />
          {item.label && <span className={styles.fanLabel}>{item.label}</span>}
        </li>
      ))}
    </ul>
  );
}
