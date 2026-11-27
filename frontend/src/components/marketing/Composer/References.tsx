"use client";

import { ImagePlus, X } from "lucide-react";
import { useState } from "react";
import { MediaLibrary } from "@/components/media-library";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import { useMarketing } from "../MarketingContext";
import styles from "./main.module.css";

/** Optional reference photos: a thumbnail with its `@ImageN` label and a remove button, then the "+" to add one. */
export function References() {
  const { state, addReference, removeReference } = useMarketing();
  const [library, setLibrary] = useState(false);
  const { product, avatar, references } = state.composer;
  const tokens = imageTokenAssignments({ product, avatar, references }).filter((t) => t.kind === "reference");

  return (
    <div className={styles.references}>
      {references.map((reference, index) => (
        <div key={`${reference.url}:${index}`} className={styles.reference}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={reference.url} alt={reference.name} />
          <span className={styles.referenceToken}>{tokens[index]?.token}</span>
          <button
            type="button"
            className={styles.remove}
            aria-label={`Remove reference photo ${index + 1}`}
            onClick={() => removeReference(index)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
      <button type="button" className={styles.addReference} onClick={() => setLibrary(true)}>
        <ImagePlus size={18} aria-hidden="true" />
        <span>Photo</span>
      </button>
      <MediaLibrary
        open={library}
        title="Add a reference photo"
        onPick={addReference}
        onClose={() => setLibrary(false)}
      />
    </div>
  );
}
