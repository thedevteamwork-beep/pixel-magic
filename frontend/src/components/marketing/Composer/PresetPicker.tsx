"use client";

import { ChevronDown, Film, MapPin, X, Zap } from "lucide-react";
import { useState } from "react";
import { useMarketing } from "../MarketingContext";
import { StyleModal, type StyleKind } from "../StyleModal";
import styles from "./main.module.css";

const LABELS: Record<StyleKind, string> = { format: "Style", hook: "Hook", setting: "Setting" };
const ICONS = { format: Film, hook: Zap, setting: MapPin } as const;

/** A chip in the composer for the style, hook or setting: it opens the Choose style modal, and × clears the choice. */
export function PresetPicker({ kind }: { kind: StyleKind }) {
  const { state, selectFormat, selectHook, selectSetting } = useMarketing();
  const [open, setOpen] = useState(false);
  const label = LABELS[kind];
  const Icon = ICONS[kind];
  const chosen =
    kind === "format" ? state.composer.format : kind === "hook" ? state.composer.hook : state.composer.setting;

  function clear() {
    if (kind === "format") selectFormat();
    else if (kind === "hook") selectHook();
    else selectSetting();
  }

  return (
    <>
      <div className={styles.chip} data-active={Boolean(chosen)}>
        <button
          type="button"
          className={styles.chipMain}
          aria-haspopup="dialog"
          aria-label={chosen ? `Change ${label.toLowerCase()}: ${chosen.title}` : `Choose a ${label.toLowerCase()}`}
          title={label}
          onClick={() => setOpen(true)}
        >
          <Icon size={15} aria-hidden="true" />
          <span className={styles.chipText}>{chosen?.title ?? label}</span>
          {!chosen && <ChevronDown size={13} aria-hidden="true" className={styles.chipChevron} />}
        </button>
        {chosen && (
          <button
            type="button"
            className={styles.chipClear}
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={clear}
          >
            <X size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      <StyleModal kind={kind} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
