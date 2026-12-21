import { Check, Pencil, Sparkles } from "lucide-react";
import type { AdFormat, PromptPreset } from "@/types/marketing";
import { Media } from "@/ui/Media";
import styles from "./main.module.css";

/** A style, hook or setting as the modal lists it. */
export type StyleItem = {
  key: string;
  title: string;
  description: string;
  prompt: string;
  category: string;
  previewUrl?: string;
  imageUrl?: string;
  mine: boolean;
  value: AdFormat | PromptPreset;
};

type StyleCardProps = {
  item: StyleItem;
  chosen: boolean;
  /** Hooks and settings can be customized; styles can't. */
  editable: boolean;
  onChoose: () => void;
  onEdit: () => void;
};

/** A preview card: the muted preview video (its picture while it loads), the name and what it does under it, a pencil to customize. */
export function StyleCard({ item, chosen, editable, onChoose, onEdit }: StyleCardProps) {
  return (
    <div className={styles.card} data-chosen={chosen}>
      <button
        type="button"
        className={styles.cardPick}
        aria-pressed={chosen}
        title={item.description}
        onClick={onChoose}
      >
        <span className={styles.cardMedia}>
          {item.previewUrl ? (
            <Media media={{ kind: "video", src: item.previewUrl, poster: item.imageUrl, alt: "" }} fill unloadWhenFar />
          ) : item.imageUrl ? (
            // The preview pictures' host isn't one next/image is configured for.
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.cardImage} src={item.imageUrl} alt="" loading="lazy" />
          ) : (
            <span className={styles.cardBlank} aria-hidden="true">
              <Sparkles size={20} />
              <small>{item.description || item.prompt}</small>
            </span>
          )}
          {item.mine && <span className={styles.cardTag}>Mine</span>}
          {chosen && (
            <span className={styles.cardCheck} aria-hidden="true">
              <Check size={13} />
            </span>
          )}
        </span>
        <span className={styles.cardTitle}>{item.title}</span>
        {/* What this one does, so the name alone does not have to explain it (a tooltip never shows on a phone). */}
        {item.description && <span className={styles.cardNote}>{item.description}</span>}
      </button>
      {editable && (
        <button
          type="button"
          className={styles.cardEdit}
          aria-label={`${item.mine ? "Edit" : "Customize"} ${item.title}`}
          title={item.mine ? "Edit" : "Customize"}
          onClick={onEdit}
        >
          <Pencil size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
