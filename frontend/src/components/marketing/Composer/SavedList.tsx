"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { AssetsStatus } from "../MarketingContext";
import styles from "./main.module.css";

type SavedItem = { id: string; url: string; name: string };

type SavedListProps = {
  /** What the list holds, in the plural: "products". */
  noun: string;
  items: SavedItem[];
  status: AssetsStatus;
  onPick: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onRetry: () => void;
};

/** The user's saved products or avatars: pick one, edit it, or delete it (with Undo). */
export function SavedList({ noun, items, status, onPick, onEdit, onDelete, onRetry }: SavedListProps) {
  if (status === "error") {
    return (
      <p className={styles.note} role="alert">
        Couldn&apos;t load your {noun}.{" "}
        <button type="button" className={styles.linkButton} onClick={onRetry}>
          Retry
        </button>
      </p>
    );
  }
  if (status !== "ready") return <p className={styles.note}>Loading…</p>;
  if (items.length === 0) return <p className={styles.note}>No saved {noun} yet.</p>;
  return (
    <ul className={styles.saved}>
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" className={styles.savedPick} onClick={() => onPick(item.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt="" />
            <span>{item.name}</span>
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={`Edit ${item.name}`}
            onClick={() => onEdit(item.id)}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={`Delete ${item.name}`}
            onClick={() => onDelete(item.id)}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
