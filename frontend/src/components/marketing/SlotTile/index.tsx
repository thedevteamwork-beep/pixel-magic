import { Loader2, Plus, X } from "lucide-react";
import styles from "./main.module.css";

type SlotTileProps = {
  /** What goes in the slot: "Product", "Avatar". */
  label: string;
  /** Generate needs it: an empty tile shows a lime cue. */
  required?: boolean;
  /** "Required" or "Optional", shown while the slot is empty (not on compact tiles). */
  hint?: string;
  /** The empty tile's call to action (large tiles): "Add your product". */
  emptyText?: string;
  /** The photo in the slot. */
  image?: string;
  /** Its name, shown on a large tile. */
  name?: string;
  /** What is happening while the slot fills ("Loading product…"): a spinner, and the text on a large tile. */
  busy?: string;
  /** Small in the composer, compact when it is docked, large in the Recreate modal. */
  size?: "small" | "compact" | "large";
  /** Rings the tile for a moment, to point the user at it. */
  attention?: boolean;
  /** The open button's accessible name: "Add your product", "Change product: Mug". */
  openLabel: string;
  onOpen: () => void;
  /** Shown as × on a filled tile. */
  onRemove?: () => void;
  removeLabel?: string;
};

/** A square slot for a photo: "+" and its label while empty, the photo with × once filled. */
export function SlotTile({
  label,
  required = false,
  hint,
  emptyText,
  image,
  name,
  busy,
  size = "small",
  attention = false,
  openLabel,
  onOpen,
  onRemove,
  removeLabel,
}: SlotTileProps) {
  const filled = Boolean(image) && !busy;
  return (
    <div
      className={styles.tile}
      data-size={size}
      data-filled={filled}
      data-required={required}
      data-attention={attention}
    >
      <button
        type="button"
        className={styles.open}
        aria-label={busy ?? openLabel}
        aria-busy={Boolean(busy)}
        title={busy ?? name}
        onClick={onOpen}
      >
        {filled ? (
          // Signed storage URLs come from hosts next/image isn't configured for.
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.image} src={image} alt="" />
        ) : (
          <span className={styles.icon} aria-hidden="true">
            {busy ? <Loader2 size={16} className={styles.spin} /> : <Plus size={16} />}
          </span>
        )}
        {!filled && size === "large" && <strong className={styles.call}>{busy ?? emptyText ?? label}</strong>}
        <span className={styles.text}>
          <span className={styles.label}>{filled && size === "large" && name ? name : label}</span>
          {/* The lime cue already marks a required slot; an optional one says so in small type. */}
          {hint && !filled && !required && size === "small" && <span className={styles.smallHint}>{hint}</span>}
        </span>
      </button>
      {hint && !filled && size === "large" && <span className={styles.hint}>{hint}</span>}
      {filled && onRemove && (
        <button type="button" className={styles.remove} aria-label={removeLabel} onClick={onRemove}>
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
