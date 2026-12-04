"use client";

import { AssetDialog, type AssetDialogProps } from "./AssetDialog";

/** Saves a photo as an avatar, or renames a saved one. */
export function AvatarDialog({ editing, ...props }: AssetDialogProps & { editing?: boolean }) {
  return (
    <AssetDialog
      {...props}
      title={editing ? "Edit avatar" : "Create avatar"}
      nameLabel="Avatar name"
      descriptionHint="Who they are: age, look, style"
      submit={editing ? "Save" : "Create avatar"}
    />
  );
}
