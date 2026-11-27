import { galleryVideoUrl, type GalleryFamily } from "@/lib/marketing/gallery";
import { LazyVideo } from "@/ui/LazyVideo";
import type { GalleryTemplate } from "@/types/marketing";
import styles from "./main.module.css";

type FamilyCardProps = {
  family: GalleryFamily;
  onUse: (template: GalleryTemplate) => void;
};

/** One template family: its variants as looping previews; choosing one applies it. */
export function FamilyCard({ family, onUse }: FamilyCardProps) {
  const description = family.variants[0]?.description ?? "";
  return (
    <article className={styles.card}>
      <div className={styles.variants}>
        {family.variants.map((variant, index) => {
          const name = `${family.title} ${index + 1}`;
          return (
            <button
              key={variant.templateKey}
              type="button"
              className={styles.variant}
              aria-label={`Use ${name}`}
              onClick={() => onUse(variant)}
            >
              <LazyVideo src={galleryVideoUrl(variant)} label={name} className={styles.video} />
              <span className={styles.number} aria-hidden="true">
                {index + 1}
              </span>
            </button>
          );
        })}
      </div>
      <h3>{family.title}</h3>
      <p>{description}</p>
    </article>
  );
}
