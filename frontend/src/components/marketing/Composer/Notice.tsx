"use client";

import { X } from "lucide-react";
import { useEffect } from "react";
import { useMarketing } from "../MarketingContext";
import styles from "./main.module.css";

// Matches the time a removal can be undone.
const NOTICE_MS = 5000;

/** A short message with an optional action (Undo), shown above the composer. */
export function Notice() {
  const { state, dispatch } = useMarketing();
  const { notice } = state;

  const id = notice?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => dispatch({ type: "dismiss-notice" }), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [id, dispatch]);

  if (!notice) return null;
  return (
    <div className={styles.notice} role="status">
      <span>{notice.text}</span>
      {notice.action && (
        <button
          type="button"
          onClick={() => {
            notice.action?.run();
            dispatch({ type: "dismiss-notice" });
          }}
        >
          {notice.action.label}
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={() => dispatch({ type: "dismiss-notice" })}>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
