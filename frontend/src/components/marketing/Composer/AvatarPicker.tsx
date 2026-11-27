"use client";

import { ImagePlus } from "lucide-react";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useMarketing, type SavedAvatar } from "../MarketingContext";
import { SavedList } from "./SavedList";
import styles from "./main.module.css";

type AvatarPickerProps = {
  open: boolean;
  onClose: () => void;
  onPick: (avatar: SavedAvatar) => void;
  onBrowse: () => void;
  onEdit: (avatar: SavedAvatar) => void;
};

/** How to add an avatar: browse photos and presets, or reuse a saved one. */
export function AvatarPicker({ open, onClose, ...rest }: AvatarPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add an avatar" className={styles.picker}>
      <Body {...rest} />
    </Modal>
  );
}

function Body({ onPick, onBrowse, onEdit }: Omit<AvatarPickerProps, "open" | "onClose">) {
  const { state, avatars, ensureAssets, removeAvatar } = useMarketing();
  const find = (id: string) => avatars.find((a) => a.projectId === id);

  return (
    <div className={styles.pickerBody}>
      <Button variant="outline" onClick={onBrowse}>
        <ImagePlus size={16} aria-hidden="true" /> Choose a photo or preset
      </Button>

      <h3 className={styles.heading}>My avatars</h3>
      <SavedList
        noun="avatars"
        items={avatars.map((a) => ({ id: a.projectId, url: a.url, name: a.name }))}
        status={state.assetsStatus}
        onPick={(id) => {
          const avatar = find(id);
          if (avatar) onPick(avatar);
        }}
        onEdit={(id) => {
          const avatar = find(id);
          if (avatar) onEdit(avatar);
        }}
        onDelete={(id) => {
          const avatar = find(id);
          if (avatar) removeAvatar(avatar);
        }}
        onRetry={() => void ensureAssets().catch(() => undefined)}
      />
    </div>
  );
}
