"use client";

import { CloudUpload, Link2, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AdProduct } from "@/types/marketing";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { Skeleton } from "@/ui/Skeleton";
import { useMarketing } from "../MarketingContext";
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

/** How to add a product: a saved one from the grid, a new photo, or a link. */
export function ProductPicker({ open, onClose, ...rest }: ProductPickerProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add your product"
      className={`${styles.picker} ${styles.productPicker}`}
    >
      <Body {...rest} />
    </Modal>
  );
}

function Body({ error, onPick, onLink, onChoosePhoto, onEdit }: Omit<ProductPickerProps, "open" | "onClose">) {
  const { state, products, ensureAssets, removeProduct } = useMarketing();
  const [url, setUrl] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const link = url.trim();
    if (link) onLink(link);
  }

  return (
    <div className={styles.productBody}>
      <div className={styles.productTop}>
        <span className={styles.productTab}>Products</span>
        <button
          type="button"
          className={styles.linkPill}
          aria-expanded={linkOpen}
          onClick={() => setLinkOpen((open) => !open)}
        >
          <Link2 size={15} aria-hidden="true" /> Upload from link
        </button>
      </div>

      <div className={styles.productPanel}>
        {(linkOpen || error) && (
          <form className={styles.linkBar} onSubmit={submit}>
            <input
              type="url"
              value={url}
              placeholder="Paste a product link, https://…"
              aria-label="Product link"
              autoComplete="off"
              autoFocus={linkOpen}
              onChange={(event) => setUrl(event.target.value)}
            />
            <Button type="submit" disabled={!url.trim()}>
              Use link
            </Button>
          </form>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.productGrid}>
          <button type="button" className={styles.addTile} onClick={onChoosePhoto}>
            <span className={styles.addIcon}>
              <CloudUpload size={22} aria-hidden="true" />
            </span>
            <strong>Add product</strong>
            <small>Photo or link</small>
          </button>
          {state.assetsStatus === "ready" &&
            products.map((product) => (
              <div key={product.projectId} className={styles.productTile}>
                <button
                  type="button"
                  className={styles.productPick}
                  aria-label={`Use ${product.name}`}
                  onClick={() => onPick(product)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.url} alt="" loading="lazy" />
                  <span>{product.name}</span>
                </button>
                <div className={styles.productActions}>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={`Edit ${product.name}`}
                    onClick={() => onEdit(product)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={`Delete ${product.name}`}
                    onClick={() => removeProduct(product)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          {state.assetsStatus !== "ready" &&
            state.assetsStatus !== "error" &&
            Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className={styles.productSkeleton} />)}
        </div>

        {state.assetsStatus === "error" && (
          <p className={styles.note} role="alert">
            Couldn&apos;t load your products.{" "}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => void ensureAssets().catch(() => undefined)}
            >
              Retry
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
