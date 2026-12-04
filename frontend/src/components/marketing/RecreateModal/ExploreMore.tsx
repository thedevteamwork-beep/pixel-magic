import type { ExploreItem } from "@/lib/marketing/explore";
import { galleryVideoUrl } from "@/lib/marketing/gallery";
import type { GalleryTemplate } from "@/types/marketing";
import { Media } from "@/ui/Media";
import styles from "./main.module.css";

type ExploreMoreProps = {
  items: readonly ExploreItem[];
  /** While the ad is being made the template can't change. */
  disabled: boolean;
  onPick: (template: GalleryTemplate) => void;
};

/** Other templates of the same category; one opens in the modal in place of this one. */
export function ExploreMore({ items, disabled, onPick }: ExploreMoreProps) {
  if (items.length === 0) return null;
  return (
    <section className={styles.more} aria-labelledby="recreate-more-title" inert={disabled}>
      <h3 id="recreate-more-title">Explore more</h3>
      <ul className={styles.moreGrid}>
        {items.map((item) => (
          <li key={item.template.templateKey}>
            <button
              type="button"
              className={styles.moreTile}
              aria-label={`Open ${item.title} ${item.variant}`}
              onClick={() => onPick(item.template)}
            >
              <span className={styles.moreMedia}>
                <Media
                  media={{ kind: "video", src: galleryVideoUrl(item.template), alt: "" }}
                  fill
                  unloadWhenFar
                  stillFrame
                />
              </span>
              <span className={styles.moreTitle} aria-hidden="true">
                {item.title}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
