"use client";

import { Loader2, Plus, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { presetAvatars } from "@/components/marketing/templates";
import { MediaLibrary } from "@/components/media-library";
import { nameFromFile } from "@/lib/marketing/assets";
import type { LibraryItem, PickedMedia } from "@/lib/media-library/api";
import { useMarketing, type SavedAvatar } from "../MarketingContext";
import { AvatarDialog } from "./AvatarDialog";
import { AvatarPicker } from "./AvatarPicker";
import styles from "./main.module.css";

type Dialog = { media: PickedMedia } | { avatar: SavedAvatar };

const item = (key: string, p: { url: string; name: string; source: LibraryItem["source"]; uploadId?: string }) => ({
  key,
  mimeType: "image/jpeg",
  createdAt: "",
  ...p,
});

/** The optional avatar (`@Image2`): shows it, and opens the picker. */
export function AvatarSlot() {
  const { state, avatars, ensureAssets, pickAvatar, clearAvatar, createAvatar, editAvatar } = useMarketing();
  const [picker, setPicker] = useState(false);
  const [library, setLibrary] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const { avatar } = state.composer;

  // The tab loads after the list has, so it reads the latest list rather than the one it was made with.
  const latest = useRef(avatars);
  useEffect(() => {
    latest.current = avatars;
  }, [avatars]);
  const extraTabs = useMemo(
    () => [
      {
        id: "avatars",
        label: "My avatars",
        load: async () => {
          await ensureAssets();
          const items = latest.current.map((a) =>
            item(`avatar:${a.projectId}`, { url: a.url, name: a.name, source: "avatar", uploadId: a.uploadId }),
          );
          return { items, nextCursor: null };
        },
      },
      {
        id: "presets",
        label: "Presets",
        load: async () => ({
          items: presetAvatars.map((p) => item(`preset:${p.id}`, { url: p.url, name: p.name, source: "preset" })),
          nextCursor: null,
        }),
      },
    ],
    [ensureAssets],
  );

  function pickFromLibrary(media: PickedMedia) {
    if (media.source === "influencer") return void pickAvatar({ source: "influencer", media });
    if (media.source === "preset") {
      const preset = presetAvatars.find((p) => p.url === media.url);
      if (preset) return void pickAvatar({ source: "preset", preset });
    }
    if (media.source === "avatar") {
      const saved = avatars.find((a) => a.uploadId === media.uploadId);
      if (saved) return void pickAvatar({ source: "saved", avatar: saved });
    }
    setDialog({ media });
  }

  const busy = state.avatarBusy;
  const label = avatar ? `Change avatar: ${avatar.name}` : "Add an avatar";

  return (
    <div className={styles.slot}>
      <button type="button" className={styles.slotMain} aria-label={label} onClick={() => setPicker(true)}>
        <span className={styles.thumb} data-empty={!avatar}>
          {busy ? (
            <Loader2 size={20} className={styles.spin} aria-hidden="true" />
          ) : avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar.url} alt="" />
          ) : (
            <Plus size={20} aria-hidden="true" />
          )}
        </span>
        <span className={styles.slotText}>
          <span className={styles.token}>{avatar && !busy ? "@Image2" : "Avatar"}</span>
          <span className={styles.name}>{busy ? "Getting avatar…" : (avatar?.name ?? "Optional")}</span>
        </span>
      </button>
      {avatar && !busy && (
        <button type="button" className={styles.remove} aria-label="Remove avatar" onClick={clearAvatar}>
          <X size={14} aria-hidden="true" />
        </button>
      )}

      <AvatarPicker
        open={picker}
        onClose={() => setPicker(false)}
        onPick={(saved) => {
          void pickAvatar({ source: "saved", avatar: saved });
          setPicker(false);
        }}
        onBrowse={() => {
          setPicker(false);
          setLibrary(true);
        }}
        onEdit={(saved) => {
          setPicker(false);
          setDialog({ avatar: saved });
        }}
      />
      <MediaLibrary
        open={library}
        title="Choose an avatar"
        extraTabs={extraTabs}
        onPick={pickFromLibrary}
        onClose={() => setLibrary(false)}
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
              : createAvatar(dialog.media, name, description)
          }
        />
      )}
    </div>
  );
}
