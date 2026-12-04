import { CloudUpload, Loader2 } from "lucide-react";
import { useRef } from "react";
import { REFERENCE_MIME_TYPES } from "@/constants/image-generator";
import { Skeleton } from "@/ui/Skeleton";
import type { LibraryItem } from "@/lib/media-library/api";
import styles from "./main.module.css";

type MediaGridProps = {
  items: LibraryItem[];
  /** The key of the item being copied into the user's uploads, if any. */
  pickingKey: string | null;
  /** Shows the "Upload media" tile first; called with the chosen file. */
  onUploadFile?: (file: File) => void;
  uploading: boolean;
  disabled: boolean;
  onPick: (item: LibraryItem) => void;
  /** Placeholder tiles after the real ones while the list loads, so they sit beside the upload tile. */
  loading?: boolean;
};

/** The tiles: an optional "Upload media" tile, then one button per image. */
export function MediaGrid({ items, pickingKey, onUploadFile, uploading, disabled, onPick, loading }: MediaGridProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className={styles.grid}>
      {onUploadFile && (
        <>
          <input
            ref={input}
            className={styles.file}
            type="file"
            accept={REFERENCE_MIME_TYPES.join(",")}
            tabIndex={-1}
            aria-label="Upload media"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) onUploadFile(file);
              event.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            className={styles.uploadTile}
            disabled={disabled}
            onClick={() => input.current?.click()}
          >
            {uploading ? (
              <Loader2 size={22} className={styles.spin} aria-hidden="true" />
            ) : (
              <CloudUpload size={22} aria-hidden="true" />
            )}
            <strong>{uploading ? "Uploading…" : "Upload media"}</strong>
            <small>JPEG, PNG or WebP, up to 20 MB</small>
          </button>
        </>
      )}
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          className={styles.tile}
          aria-label={`Use ${item.name}`}
          aria-busy={pickingKey === item.key}
          data-busy={pickingKey === item.key}
          disabled={disabled && pickingKey !== item.key}
          onClick={() => onPick(item)}
        >
          {/* Signed storage URLs come from hosts next/image isn't configured for. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.image} src={item.url} alt="" loading="lazy" />
          {pickingKey === item.key && (
            <span className={styles.busy}>
              <Loader2 size={22} className={styles.spin} aria-hidden="true" />
            </span>
          )}
        </button>
      ))}
      {loading && Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className={styles.skeletonTile} />)}
    </div>
  );
}
