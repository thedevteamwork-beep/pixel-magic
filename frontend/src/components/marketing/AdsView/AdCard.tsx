"use client";

import { Download, Info, MoreHorizontal, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cssAspectRatio } from "@/helpers/studio";
import type { AdCard as AdCardData } from "@/lib/marketing/ads";
import { Button } from "@/ui/Button";
import { GenerationLoader } from "@/ui/GenerationLoader";
import styles from "./main.module.css";

type AdCardProps = {
  card: AdCardData;
  onReuse: (card: AdCardData) => void;
  onDelete: (card: AdCardData) => void;
  onRetry: (card: AdCardData) => void;
  onDownload: (card: AdCardData) => void;
  onDetails: (card: AdCardData) => void;
};

/** One ad tile: a loader while it is made, the video once done, the reason and a retry if it failed. */
export function AdCard({ card, onReuse, onDelete, onRetry, onDownload, onDetails }: AdCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const away = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  const pick = (action: (card: AdCardData) => void) => () => {
    setMenuOpen(false);
    action(card);
  };

  const play = () => void videoRef.current?.play().catch(() => undefined);
  const stop = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  };

  return (
    <article className={styles.card} data-status={card.status}>
      <div
        className={styles.frame}
        style={{ aspectRatio: cssAspectRatio(card.aspectRatio) }}
        onMouseEnter={play}
        onMouseLeave={stop}
      >
        {card.status === "running" && (
          <>
            <GenerationLoader />
            <p className={styles.frameNote}>Creating your ad…</p>
          </>
        )}
        {card.status === "done" && card.videoUrl && (
          <video
            ref={videoRef}
            className={styles.video}
            src={card.videoUrl}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={card.title}
          />
        )}
        {card.status === "failed" && (
          <div className={styles.failed}>
            <p>{card.error}</p>
            <div className={styles.failedActions}>
              <Button size="sm" onClick={() => onRetry(card)}>
                <RotateCcw size={14} aria-hidden="true" /> Retry
              </Button>
              <Button size="sm" variant="outline" onClick={() => onReuse(card)}>
                <Undo2 size={14} aria-hidden="true" /> Reuse input
              </Button>
            </div>
          </div>
        )}
        {card.ad.sample && <span className={styles.badge}>Sample</span>}
        {card.status === "done" && (
          <div className={styles.menu} ref={menuRef}>
            <button
              type="button"
              className={styles.menuButton}
              aria-label="Ad options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <MoreHorizontal size={16} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className={styles.menuList} role="menu">
                <button type="button" role="menuitem" onClick={pick(onDownload)} disabled={!card.videoUrl}>
                  <Download size={14} aria-hidden="true" /> Download
                </button>
                <button type="button" role="menuitem" onClick={pick(onReuse)}>
                  <Undo2 size={14} aria-hidden="true" /> Reuse input
                </button>
                <button type="button" role="menuitem" onClick={pick(onDetails)}>
                  <Info size={14} aria-hidden="true" /> Details
                </button>
                <button type="button" role="menuitem" data-danger="true" onClick={pick(onDelete)}>
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
