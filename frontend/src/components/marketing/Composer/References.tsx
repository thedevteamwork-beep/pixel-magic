"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { MediaLibrary } from "@/components/media-library";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import { NEUTRAL_THUMB } from "../constants";
import { useMarketing } from "../MarketingContext";
import styles from "./main.module.css";

/** The reference photos added so far, above the prompt: a thumbnail with its `@ImageN` label and a remove button. */
export function References() {
  const { state, removeReference } = useMarketing();
  const { product, avatar, references } = state.composer;
  const tokens = imageTokenAssignments({ product, avatar, references }).filter((t) => t.kind === "reference");
  if (references.length === 0) return null;

  return (
    <div className={styles.references} role="group" aria-label="Reference photos">
      {references.map((reference, index) => (
        <div key={`${reference.url}:${index}`} className={styles.reference}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={reference.url || NEUTRAL_THUMB} alt={reference.name} />
          <span className={styles.referenceToken}>{tokens[index]?.token}</span>
          <button
            type="button"
            className={styles.remove}
            aria-label={`Remove reference photo ${index + 1}`}
            onClick={() => removeReference(index)}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** "+": adds an optional reference photo from the media library. */
export function AddReference() {
  const { addReference } = useMarketing();
  const [library, setLibrary] = useState(false);

  return (
    <>
      <button
        type="button"
        className={styles.iconChip}
        aria-label="Add a reference photo"
        title="Add a reference photo"
        onClick={() => setLibrary(true)}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
      <MediaLibrary
        open={library}
        title="Add a reference photo"
        onPick={addReference}
        onClose={() => setLibrary(false)}
      />
    </>
  );
}
