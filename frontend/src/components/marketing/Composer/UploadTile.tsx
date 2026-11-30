"use client";

import { FileUp, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { REFERENCE_MIME_TYPES } from "@/constants/image-generator";
import { imageFileError, uploadImage } from "@/lib/ai-influencer/upload";
import type { PickedMedia } from "@/lib/media-library/api";
import { messageForError } from "@/lib/generate/messages";
import { useMarketing } from "../MarketingContext";
import styles from "./main.module.css";

type UploadTileProps = {
  title: string;
  hint: string;
  /** Called with the uploaded photo, ready for the name dialog. */
  onMedia: (media: PickedMedia) => void;
};

/** The first tile of a picker: opens the computer's file picker, uploads the photo, then hands it on. */
export function UploadTile({ title, hint, onMedia }: UploadTileProps) {
  const { state } = useMarketing();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function choose(file: File) {
    const problem = imageFileError(file);
    if (problem) return setError(problem);
    setError("");
    setUploading(true);
    try {
      const url = URL.createObjectURL(file);
      // Sample mode saves nothing, so the photo stays in this tab.
      const uploadId = state.sample ? crypto.randomUUID() : await uploadImage(file);
      onMedia({ uploadId, url, mimeType: file.type, name: file.name, source: "upload" });
    } catch (failure) {
      setError(messageForError(failure));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        className={styles.fileInput}
        type="file"
        accept={REFERENCE_MIME_TYPES.join(",")}
        tabIndex={-1}
        aria-label={title}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void choose(file);
          event.currentTarget.value = "";
        }}
      />
      <button type="button" className={styles.addTile} disabled={uploading} onClick={() => input.current?.click()}>
        <span className={styles.addIcon}>
          {uploading ? (
            <Loader2 size={22} className={styles.spin} aria-hidden="true" />
          ) : (
            <FileUp size={22} aria-hidden="true" />
          )}
        </span>
        <strong>{uploading ? "Uploading…" : title}</strong>
        <small role={error ? "alert" : undefined}>{error || hint}</small>
      </button>
    </>
  );
}
