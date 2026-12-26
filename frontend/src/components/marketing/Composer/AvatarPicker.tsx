"use client";

import { Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { listGenerationItems, pickItem, type LibraryItem, type PickedMedia } from "@/lib/media-library/api";
import type { TemplateAvatar } from "@/lib/marketing/composer";
import type { PresetAvatar } from "@/types/marketing";
import { Modal } from "@/ui/Modal";
import { Skeleton } from "@/ui/Skeleton";
import { loadInfluencerNames } from "../../media-library";
import { influencerPromo, PromoCard } from "../../media-library/PromoCard";
import { presetAvatars } from "../templates";
import { useMarketing, type SavedAvatar } from "../MarketingContext";
import { UploadTile } from "./UploadTile";
import styles from "./main.module.css";

type AvatarPickerProps = {
  open: boolean;
  /** The applied template's character, when the slot holds another avatar or none. */
  templateAvatar?: TemplateAvatar;
  onClose: () => void;
  onRestoreTemplate: () => void;
  onPick: (avatar: SavedAvatar) => void;
  onPickPreset: (preset: PresetAvatar) => void;
  onPickInfluencer: (media: PickedMedia) => void;
  /** A photo chosen from the computer and uploaded, ready to be named. */
  onMedia: (media: PickedMedia) => void;
  onEdit: (avatar: SavedAvatar) => void;
};

type Tab = "mine" | "presets" | "influencers";
const TABS: { id: Tab; label: string }[] = [
  { id: "mine", label: "My avatars" },
  { id: "presets", label: "Presets" },
  { id: "influencers", label: "AI Influencer" },
];

/** How to add an avatar: one of yours, a ready-made one, or a portrait from your AI influencers. */
export function AvatarPicker({ open, onClose, ...rest }: AvatarPickerProps) {
  return (
    <Modal open={open} onClose={onClose} title="Add an avatar" className={`${styles.picker} ${styles.productPicker}`}>
      <Body onClose={onClose} {...rest} />
    </Modal>
  );
}

function Body({
  templateAvatar,
  onRestoreTemplate,
  onPick,
  onPickPreset,
  onPickInfluencer,
  onMedia,
  onEdit,
  onClose,
}: Omit<AvatarPickerProps, "open">) {
  const { state, avatars, ensureAssets, removeAvatar } = useMarketing();
  const [tab, setTab] = useState<Tab>("mine");

  // The body mounts with the modal, so My avatars is asked for when the picker opens, not before. It loads once.
  useEffect(() => {
    void ensureAssets().catch(() => undefined);
  }, [ensureAssets]);

  return (
    <div className={styles.productBody}>
      <div className={styles.pickTabs} role="tablist" aria-label="Where to choose an avatar from">
        {TABS.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            role="tab"
            aria-selected={tab === candidate.id}
            className={styles.pickTab}
            onClick={() => setTab(candidate.id)}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className={styles.productPanel}>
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

        {tab === "mine" && (
          <div className={styles.productGrid}>
            <UploadTile title="Add avatar" hint="From a photo" onMedia={onMedia} />
            {state.assetsStatus === "ready" &&
              avatars.map((avatar) => (
                <div key={avatar.projectId} className={styles.productTile}>
                  <button
                    type="button"
                    className={styles.productPick}
                    aria-label={`Use ${avatar.name}`}
                    onClick={() => onPick(avatar)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar.url} alt="" loading="lazy" />
                    <span>{avatar.name}</span>
                  </button>
                  <div className={styles.productActions}>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Edit ${avatar.name}`}
                      onClick={() => onEdit(avatar)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Delete ${avatar.name}`}
                      onClick={() => removeAvatar(avatar)}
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
        )}
        {tab === "mine" && state.assetsStatus === "error" && (
          <p className={styles.note} role="alert">
            Couldn&apos;t load your avatars.{" "}
            <button
              type="button"
              className={styles.linkButton}
              onClick={() => void ensureAssets().catch(() => undefined)}
            >
              Retry
            </button>
          </p>
        )}

        {tab === "presets" && (
          <div className={styles.productGrid}>
            {presetAvatars.map((preset) => (
              <div key={preset.id} className={styles.productTile}>
                <button
                  type="button"
                  className={styles.productPick}
                  aria-label={`Use ${preset.name}`}
                  onClick={() => onPickPreset(preset)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preset.url} alt="" loading="lazy" />
                  <span>{preset.name}</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "influencers" && <InfluencerTab onPick={onPickInfluencer} onNavigate={onClose} />}
      </div>
    </div>
  );
}

type InfluencerState = { status: "loading" | "ready" | "error"; items: LibraryItem[] };

/** Portraits from the user's AI influencers. Picking one copies it into their uploads first. */
function InfluencerTab({ onPick, onNavigate }: { onPick: (media: PickedMedia) => void; onNavigate: () => void }) {
  const [state, setState] = useState<InfluencerState>({ status: "loading", items: [] });
  const [attempt, setAttempt] = useState(0);
  const [pickingKey, setPickingKey] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void (async () => {
      try {
        const names = await loadInfluencerNames();
        const page = await listGenerationItems(
          api,
          { range: "all", order: "desc" },
          { projectType: "ai-influencer", names },
        );
        if (current) setState({ status: "ready", items: page.items });
      } catch {
        if (current) setState({ status: "error", items: [] });
      }
    })();
    return () => {
      current = false;
    };
  }, [attempt]);

  async function pick(item: LibraryItem) {
    if (pickingKey) return;
    setPickingKey(item.key);
    setFailed(false);
    try {
      onPick(await pickItem(item));
    } catch {
      setFailed(true);
      setPickingKey(null);
    }
  }

  function retry() {
    setState({ status: "loading", items: [] });
    setAttempt((count) => count + 1);
  }

  if (state.status === "error") {
    return (
      <p className={styles.note} role="alert">
        Couldn&apos;t load your influencers.{" "}
        <button type="button" className={styles.linkButton} onClick={retry}>
          Retry
        </button>
      </p>
    );
  }
  if (state.status === "ready" && state.items.length === 0) {
    return <PromoCard promo={influencerPromo} onNavigate={onNavigate} />;
  }
  return (
    <>
      <div className={styles.productGrid}>
        {state.status === "loading" &&
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className={styles.productSkeleton} />)}
        {state.items.map((item) => (
          <div key={item.key} className={styles.productTile}>
            <button
              type="button"
              className={styles.productPick}
              aria-label={`Use ${item.name}`}
              aria-busy={pickingKey === item.key}
              disabled={pickingKey !== null && pickingKey !== item.key}
              onClick={() => void pick(item)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.url} alt="" loading="lazy" />
              <span>{pickingKey === item.key ? "Getting avatar…" : item.name}</span>
            </button>
          </div>
        ))}
      </div>
      {failed && (
        <p className={styles.error} role="alert">
          Couldn&apos;t use this image. Try another.
        </p>
      )}
    </>
  );
}
