"use client";

import { useState, type FormEvent } from "react";
import { messageForError } from "@/lib/generate/messages";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import styles from "./main.module.css";

export const NAME_MAX = 120;
export const DESCRIPTION_MAX = 800;

export type AssetDialogProps = {
  open: boolean;
  onClose: () => void;
  /** The photo being named. */
  imageUrl: string;
  initialName: string;
  initialDescription?: string;
  onSubmit: (name: string, description: string) => Promise<void>;
};

type Labels = { title: string; submit: string; nameLabel: string; descriptionHint: string };

/** One form to name a product or an avatar and describe it. */
export function AssetDialog({ open, onClose, title, ...rest }: AssetDialogProps & Labels) {
  return (
    <Modal open={open} onClose={onClose} title={title} className={`${styles.dialog} ${styles.assetDialog}`}>
      <Form onClose={onClose} {...rest} />
    </Modal>
  );
}

function Form({
  onClose,
  imageUrl,
  initialName,
  initialDescription = "",
  onSubmit,
  submit,
  nameLabel,
  descriptionHint,
}: Omit<AssetDialogProps, "open"> & Omit<Labels, "title">) {
  const [name, setName] = useState(initialName.slice(0, NAME_MAX));
  const [description, setDescription] = useState(initialDescription);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmed = name.trim();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!trimmed || saving) return;
    setSaving(true);
    setError("");
    try {
      await onSubmit(trimmed, description.trim());
      onClose();
    } catch (failure) {
      setError(messageForError(failure));
      setSaving(false);
    }
  }

  return (
    <form className={styles.assetForm} onSubmit={(event) => void handleSubmit(event)}>
      <div className={styles.assetPhoto}>
        {/* Signed storage URLs come from hosts next/image isn't configured for. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" />
      </div>
      <div className={styles.assetFields}>
        <label className={styles.field}>
          {nameLabel}
          <input
            value={name}
            maxLength={NAME_MAX}
            required
            autoFocus
            placeholder={`Enter ${nameLabel.toLowerCase()}`}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>
            Description <small>(optional)</small>
          </span>
          <textarea
            value={description}
            maxLength={DESCRIPTION_MAX}
            rows={5}
            placeholder={descriptionHint}
            onChange={(event) => setDescription(event.target.value)}
          />
          <small className={styles.count}>
            {description.length}/{DESCRIPTION_MAX}
          </small>
        </label>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth className={styles.assetSubmit} disabled={!trimmed || saving}>
          {saving ? "Saving…" : submit}
        </Button>
      </div>
    </form>
  );
}
