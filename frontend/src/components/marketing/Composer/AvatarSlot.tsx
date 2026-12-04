"use client";

import { useState } from "react";
import { nameFromFile } from "@/lib/marketing/assets";
import type { ComposerState, TemplateAvatar } from "@/lib/marketing/composer";
import type { PickedMedia } from "@/lib/media-library/api";
import { NEUTRAL_THUMB } from "../constants";
import { useMarketing, type AvatarChoice, type SavedAvatar } from "../MarketingContext";
import { SlotTile } from "../SlotTile";
import { AvatarDialog } from "./AvatarDialog";
import { AvatarPicker } from "./AvatarPicker";

type Dialog = { media: PickedMedia } | { avatar: SavedAvatar };

/** The slot an avatar goes in: the composer's own, or one of the caller's (the Recreate modal's). */
export type AvatarTarget = {
  avatar?: ComposerState["avatar"];
  /** A preset is being copied into the user's uploads for this slot. */
  busy: boolean;
  choose: (choice: AvatarChoice) => void;
  /** Saves a photo as a new avatar and puts it in the slot. Throws a message the dialog can show. */
  create: (media: PickedMedia, name: string, description: string) => Promise<void>;
  clear: () => void;
  /** The applied template's character, offered while the slot holds another avatar or none. */
  templateAvatar?: TemplateAvatar;
  restoreTemplate?: () => void;
};

type AvatarSlotProps = { target: AvatarTarget; size?: "small" | "compact" | "large" };

/** The optional avatar (`@Image2`): a tile that shows it and opens the picker. */
export function AvatarSlot({ target, size = "small" }: AvatarSlotProps) {
  const { editAvatar } = useMarketing();
  const [picker, setPicker] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { avatar, busy } = target;

  return (
    <>
      <SlotTile
        label="Avatar"
        hint="Optional"
        emptyText="Choose avatar"
        image={avatar ? avatar.url || NEUTRAL_THUMB : undefined}
        name={avatar?.name}
        busy={busy ? "Getting avatar…" : undefined}
        size={size}
        openLabel={avatar ? `Change avatar: ${avatar.name}` : "Add an avatar (optional)"}
        onOpen={() => setPicker(true)}
        onRemove={target.clear}
        removeLabel="Remove avatar"
      />

      <AvatarPicker
        open={picker}
        templateAvatar={busy ? undefined : target.templateAvatar}
        onClose={() => setPicker(false)}
        onRestoreTemplate={() => {
          target.restoreTemplate?.();
          setPicker(false);
        }}
        onPick={(saved) => {
          target.choose({ source: "saved", avatar: saved });
          setPicker(false);
        }}
        onPickPreset={(preset) => {
          target.choose({ source: "preset", preset });
          setPicker(false);
        }}
        onPickInfluencer={(media) => {
          target.choose({ source: "influencer", media });
          setPicker(false);
        }}
        onMedia={(media) => {
          setPicker(false);
          setDialog({ media });
        }}
        onEdit={(saved) => {
          setPicker(false);
          setDialog({ avatar: saved });
        }}
      />
      {dialog && (
        <AvatarDialog
          open
          editing={"avatar" in dialog}
          imageUrl={"avatar" in dialog ? dialog.avatar.url : dialog.media.url}
          initialName={"avatar" in dialog ? dialog.avatar.name : nameFromFile(dialog.media.name)}
          initialDescription={"avatar" in dialog ? dialog.avatar.description : undefined}
          onClose={() => setDialog(null)}
          onSubmit={(name, description) =>
            "avatar" in dialog
              ? editAvatar(dialog.avatar, name, description)
              : target.create(dialog.media, name, description)
          }
        />
      )}
    </>
  );
}
