"use client";

import { useEffect, useImperativeHandle, useState, type Ref } from "react";
import type { AdProduct } from "@/types/marketing";
import { MediaLibrary } from "@/components/media-library";
import type { PickedMedia } from "@/lib/media-library/api";
import { nameFromFile } from "@/lib/marketing/assets";
import { useMarketing } from "../MarketingContext";
import { SlotTile } from "../SlotTile";
import { ProductDialog } from "./ProductDialog";
import { ProductPicker } from "./ProductPicker";

type Dialog = { media: PickedMedia } | { product: AdProduct };

/** The slot a product goes in: the composer's own, or one of the caller's (the Recreate modal's). */
export type ProductTarget = {
  product?: AdProduct;
  /** A product link is being read into this slot. */
  loading: boolean;
  /** Why the last link couldn't be read; shown in the picker. */
  error: string;
  pick: (product: AdProduct) => void;
  clear: () => void;
  /** False when the link couldn't be read, so the picker opens again with the message. */
  importLink: (url: string) => Promise<boolean>;
  upload: (media: PickedMedia, name: string, description: string) => Promise<void>;
};

/** Lets Generate point at the slot when the product is missing. */
export type ProductSlotHandle = {
  /** Opens the picker and rings the tile for a moment. */
  ask: () => void;
};

type ProductSlotProps = {
  target: ProductTarget;
  size?: "small" | "compact" | "large";
  ref?: Ref<ProductSlotHandle>;
};

/** How long the tile rings after Generate asked for the product. */
const RING_MS = 1200;

/** The required product (`@Image1`): a tile that shows it and opens the picker. */
export function ProductSlot({ target, size = "small", ref }: ProductSlotProps) {
  const { editProduct } = useMarketing();
  const [picker, setPicker] = useState(false);
  const [library, setLibrary] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  // Each ask remounts the tile (`count`), so its ring animation starts over.
  const [ring, setRing] = useState({ count: 0, on: false });
  const { product, loading } = target;

  useImperativeHandle(ref, () => ({
    ask: () => {
      setPicker(true);
      setRing((current) => ({ count: current.count + 1, on: true }));
    },
  }));

  useEffect(() => {
    if (!ring.on) return;
    const timer = setTimeout(() => setRing((current) => ({ ...current, on: false })), RING_MS);
    return () => clearTimeout(timer);
  }, [ring]);

  async function addByLink(url: string) {
    setPicker(false);
    if (!(await target.importLink(url))) setPicker(true);
  }

  return (
    <>
      <SlotTile
        key={ring.count}
        label="Product"
        required
        hint="Required"
        emptyText="Add your product"
        image={product?.url}
        name={product?.name}
        busy={loading ? "Loading product…" : undefined}
        size={size}
        attention={ring.on}
        openLabel={product ? `Change product: ${product.name}` : "Add your product (required)"}
        onOpen={() => setPicker(true)}
        onRemove={target.clear}
        removeLabel="Remove product"
      />

      <ProductPicker
        open={picker}
        error={target.error}
        onClose={() => setPicker(false)}
        onPick={(picked) => {
          target.pick(picked);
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
              : target.upload(dialog.media, name, description)
          }
        />
      )}
    </>
  );
}
