"use client";

import { ImagePlus, RotateCcw } from "lucide-react";
import type { TemplateAvatar } from "@/lib/marketing/composer";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { useMarketing, type SavedAvatar } from "../MarketingContext";
import { SavedList } from "./SavedList";
import styles from "./main.module.css";

type AvatarPickerProps = {
  open: boolean;
  /** The applied template's character, when the slot holds another avatar or none. */
  templateAvatar?: TemplateAvatar;
  onClose: () => void;
  onRestoreTemplate: () => void;
  onPick: (avatar: SavedAvatar) => void;
  onBrowse: () => void;
  onEdit: (avatar: SavedAvatar) => void;
};

/** How to add an avatar: the template's own, browse photos and presets, or reuse a saved one. */
export function AvatarPicker({ open, onClose, ...rest }: AvatarPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add an avatar" className={styles.picker}>
      <Body {...rest} />
    </Modal>
  );
}

function Body({
  templateAvatar,
  onRestoreTemplate,
  onPick,
  onBrowse,
  onEdit,
}: Omit<AvatarPickerProps, "open" | "onClose">) {
  const { state, avatars, ensureAssets, removeAvatar } = useMarketing();
  const find = (id: string) => avatars.find((a) => a.projectId === id);

  return (
    <div className={styles.pickerBody}>
      {templateAvatar && (
        <button type="button" className={styles.templateAvatar} onClick={onRestoreTemplate}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={templateAvatar.url} alt="" />
          <span>
            <strong>Use the template&apos;s avatar</strong>
            <small>The one in “{templateAvatar.name}”</small>
          </span>
          <RotateCcw size={15} aria-hidden="true" />
        </button>
      )}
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
