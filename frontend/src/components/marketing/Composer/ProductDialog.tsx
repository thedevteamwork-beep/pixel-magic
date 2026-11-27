"use client";

import { AssetDialog, type AssetDialogProps } from "./AssetDialog";

/** Names a product photo. `editing` changes the wording when a saved product is renamed. */
export function ProductDialog({ editing, ...props }: AssetDialogProps & { editing?: boolean }) {
  return (
    <AssetDialog
      {...props}
      title={editing ? "Edit product" : "Name your product"}
      nameLabel="Product name"
      descriptionHint="What it is, what it does, who it is for"
      submit={editing ? "Save" : "Add product"}
    />
  );
}
