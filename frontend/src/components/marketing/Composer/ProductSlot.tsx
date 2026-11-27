"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useState } from "react";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import type { AdProduct } from "@/types/marketing";
import { MediaLibrary } from "@/components/media-library";
import type { PickedMedia } from "@/lib/media-library/api";
import { nameFromFile } from "@/lib/marketing/assets";
import { useMarketing } from "../MarketingContext";
import { ProductDialog } from "./ProductDialog";
import { ProductPicker } from "./ProductPicker";
import styles from "./main.module.css";

type Dialog = { media: PickedMedia } | { product: AdProduct };

/** The required product (`@Image1`): shows it, and opens the picker. */
export function ProductSlot() {
  const { state, pickProduct, clearProduct, importProductLink, uploadProduct, editProduct } = useMarketing();
  const [picker, setPicker] = useState(false);
  const [library, setLibrary] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { product } = state.composer;
  const loading = state.productLoading;

  async function addByLink(url: string) {
    setPicker(false);
    if (!(await importProductLink(url))) setPicker(true);
  }

  return (
    <div className={styles.slot}>
      <button
        type="button"
        className={styles.slotMain}
        aria-label={product ? `Change product: ${product.name}` : "Add your product"}
        onClick={() => setPicker(true)}
      >
        <span className={styles.thumb} data-empty={!product}>
          {loading ? (
            <Loader2 size={20} className={styles.spin} aria-hidden="true" />
          ) : product ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.url} alt="" />
          ) : (
            <Plus size={20} aria-hidden="true" />
          )}
        </span>
        <span className={styles.slotText}>
          <span className={styles.token}>
            {product && !loading
              ? (imageTokenAssignments({ product, references: [] })[0]?.token ?? "@Image1")
              : "Product"}
          </span>
          <span className={styles.name}>{loading ? "Loading product…" : (product?.name ?? "Required")}</span>
        </span>
      </button>
      {product && !loading && (
        <button type="button" className={styles.remove} aria-label="Remove product" onClick={clearProduct}>
          <X size={14} aria-hidden="true" />
        </button>
      )}

      <ProductPicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(picked) => {
          pickProduct(picked);
          setPicker(false);
        }}
        onLink={(url) => void addByLink(url)}
        onChoosePhoto={() => {
          setPicker(false);
          setLibrary(true);
        }}
        onEdit={(picked) => {
          setPicker(false);
          setDialog({ product: picked });
        }}
      />
      <MediaLibrary
        open={library}
        title="Choose a product photo"
        onPick={(media) => setDialog({ media })}
        onClose={() => setLibrary(false)}
      />
      {dialog && (
        <ProductDialog
          open
          editing={"product" in dialog}
          imageUrl={"product" in dialog ? dialog.product.url : dialog.media.url}
          initialName={"product" in dialog ? dialog.product.name : nameFromFile(dialog.media.name)}
          initialDescription={"product" in dialog ? dialog.product.description : undefined}
          onClose={() => setDialog(null)}
          onSubmit={(name, description) =>
            "product" in dialog
              ? editProduct(dialog.product, name, description)
              : uploadProduct(dialog.media, name, description)
          }
        />
      )}
    </div>
  );
}
