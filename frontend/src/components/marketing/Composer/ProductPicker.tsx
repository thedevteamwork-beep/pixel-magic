"use client";

import { ImagePlus, Link2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AdProduct } from "@/types/marketing";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useMarketing } from "../MarketingContext";
import { SavedList } from "./SavedList";
import styles from "./main.module.css";

type ProductPickerProps = {
  open: boolean;
  /** Why the last product link couldn't be read. */
  error: string;
  onClose: () => void;
  onPick: (product: AdProduct) => void;
  onLink: (url: string) => void;
  onChoosePhoto: () => void;
  onEdit: (product: AdProduct) => void;
};

/** How to add a product: paste a link, choose a photo, or reuse a saved one. */
export function ProductPicker({ open, onClose, ...rest }: ProductPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add your product" className={styles.picker}>
      <Body {...rest} />
    </Modal>
  );
}

function Body({ error, onPick, onLink, onChoosePhoto, onEdit }: Omit<ProductPickerProps, "open" | "onClose">) {
  const { state, products, ensureAssets, removeProduct } = useMarketing();
  const [url, setUrl] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const link = url.trim();
    if (link) onLink(link);
  }

  return (
    <div className={styles.pickerBody}>
      <form className={styles.linkForm} onSubmit={submit}>
        <label className={styles.field}>
          Paste a product link
          <span className={styles.linkRow}>
            <Link2 size={16} aria-hidden="true" />
            <input
              type="url"
              value={url}
              placeholder="https://"
              autoComplete="off"
              onChange={(event) => setUrl(event.target.value)}
            />
          </span>
        </label>
        <Button type="submit" disabled={!url.trim()}>
          Use link
        </Button>
      </form>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button variant="outline" onClick={onChoosePhoto}>
        <ImagePlus size={16} aria-hidden="true" /> Choose a photo
      </Button>

      <h3 className={styles.heading}>My products</h3>
      <SavedList
        noun="products"
        items={products.map((p) => ({ id: p.projectId, url: p.url, name: p.name }))}
        status={state.assetsStatus}
        onPick={(id) => {
          const product = products.find((p) => p.projectId === id);
          if (product) onPick(product);
        }}
        onEdit={(id) => {
          const product = products.find((p) => p.projectId === id);
          if (product) onEdit(product);
        }}
        onDelete={(id) => {
          const product = products.find((p) => p.projectId === id);
          if (product) removeProduct(product);
        }}
        onRetry={() => void ensureAssets().catch(() => undefined)}
      />
    </div>
  );
}
