"use client";

import {
  ArrowDownToLine,
  Check,
  CircleAlert,
  Ellipsis,
  Heart,
  ImagePlus,
  Info,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { downloadResult } from "@/lib/image-generator/download";
import type { ImageResult, ImageRun, NextStep, NextStepOption } from "@/types/image-generator";
import { CopyButton } from "@/ui/CopyButton";
import { GenerationLoader } from "@/ui/GenerationLoader";
import { Icon } from "@/ui/Icon";
import { Media } from "@/ui/Media";
import { REMOTE_IMAGE } from "./constants";
import styles from "./main.module.css";

export type CreationsGridProps = {
  /** Every creation, newest first. */
  items: readonly ImageResult[];
  /** Generations still running or that failed, newest first; they lead the grid. */
  runs: readonly ImageRun[];
  selecting: boolean;
  selectedIds: ReadonlySet<string>;
  /** Ticks an image; the first tick starts selecting. */
  onToggleSelect: (id: string) => void;
  /** Opens the image's details. */
  onOpen: (item: ImageResult) => void;
  onFavorite: (id: string) => void;
  onReuse: (item: ImageResult) => void;
  onRerun?: (item: ImageResult) => void;
  onReference?: (item: ImageResult) => void;
  onDelete: (id: string) => void;
  nextSteps: readonly NextStepOption[];
  onNextStep: (item: ImageResult, step: NextStep) => void;
  onRetryRun?: (id: string) => void;
  onDismissRun?: (id: string) => void;
};

/** Keeps the link (open in a new tab works) but saves the file under a readable name on click. */
function download(item: ImageResult) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    void downloadResult(item);
  };
}

/** "7s", "1m 05s". */
function elapsedLabel(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`;
}

function useElapsed(startedAt: number): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return elapsedLabel(now - startedAt);
}

/**
 * The image studio's canvas once there is something in it: every creation as a tile, newest first, with the ones being
 * made (and any that failed) leading. Hovering or focusing a tile shows what to do with it; choosing it opens its
 * details.
 */
export function CreationsGrid({
  items,
  runs,
  selecting,
  selectedIds,
  onToggleSelect,
  onOpen,
  onFavorite,
  onReuse,
  onRerun,
  onReference,
  onDelete,
  nextSteps,
  onNextStep,
  onRetryRun,
  onDismissRun,
}: CreationsGridProps) {
  return (
    <ul className={styles.feedGrid} aria-label="Your creations" data-selecting={selecting}>
      {runs.flatMap((run) =>
        run.status === "failed"
          ? [
              <li key={run.id}>
                <FailedTile
                  run={run}
                  onRetry={onRetryRun && (() => onRetryRun(run.id))}
                  onDismiss={onDismissRun && (() => onDismissRun(run.id))}
                />
              </li>,
            ]
          : Array.from({ length: Math.min(4, Math.max(1, run.count)) }, (_, index) => (
              <li key={`${run.id}-${index}`}>
                <PendingTile run={run} index={index} />
              </li>
            )),
      )}
      {items.map((item) => (
        <li key={item.id}>
          <ResultTile
            item={item}
            selecting={selecting}
            selected={selectedIds.has(item.id)}
            onToggleSelect={() => onToggleSelect(item.id)}
            onOpen={() => onOpen(item)}
            onFavorite={() => onFavorite(item.id)}
            onReuse={() => onReuse(item)}
            onRerun={onRerun && (() => onRerun(item))}
            onReference={onReference && (() => onReference(item))}
            onDelete={() => onDelete(item.id)}
            nextSteps={nextSteps}
            onNextStep={(step) => onNextStep(item, step)}
          />
        </li>
      ))}
    </ul>
  );
}

function PendingTile({ run, index }: { run: ImageRun; index: number }) {
  const elapsed = useElapsed(run.startedAt);
  const images = Math.max(1, run.count);
  return (
    <div className={styles.feedTile} data-state="pending" aria-busy="true">
      <GenerationLoader />
      <div className={styles.feedCaption}>
        <strong>Creating{images > 1 ? ` ${index + 1} of ${images}` : ""}</strong>
        <span>
          {run.modelName} · {elapsed}
        </span>
      </div>
    </div>
  );
}

function FailedTile({ run, onRetry, onDismiss }: { run: ImageRun; onRetry?: () => void; onDismiss?: () => void }) {
  return (
    <div className={styles.feedTile} data-state="failed">
      <div className={styles.feedFailed}>
        <CircleAlert size={24} strokeWidth={1.6} aria-hidden="true" />
        <strong>This one didn’t come through.</strong>
        <p>{run.error ?? "Please try again."}</p>
        <div>
          {run.canRetry && onRetry && (
            <button type="button" onClick={onRetry}>
              <RotateCcw size={13} aria-hidden="true" /> Retry
            </button>
          )}
          {onDismiss && (
            <button type="button" onClick={onDismiss}>
              <X size={13} aria-hidden="true" /> Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

type MenuItem = { label: string; icon: LucideIcon; run: () => void; danger?: boolean };

function ResultTile({
  item,
  selecting,
  selected,
  onToggleSelect,
  onOpen,
  onFavorite,
  onReuse,
  onRerun,
  onReference,
  onDelete,
  nextSteps,
  onNextStep,
}: {
  item: ImageResult;
  selecting: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onOpen: () => void;
  onFavorite: () => void;
  onReuse: () => void;
  onRerun?: () => void;
  onReference?: () => void;
  onDelete: () => void;
  nextSteps: readonly NextStepOption[];
  onNextStep: (step: NextStep) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu: MenuItem[] = [
    ...(onRerun ? [{ label: "Generate again", icon: RefreshCw, run: onRerun }] : []),
    { label: "Reuse prompt and settings", icon: Undo2, run: onReuse },
    ...(onReference ? [{ label: "Use as reference", icon: ImagePlus, run: onReference }] : []),
    { label: "Image details", icon: Info, run: onOpen },
    { label: "Remove from history", icon: Trash2, run: onDelete, danger: true },
  ];

  return (
    <article className={styles.feedTile} data-tile data-selected={selected} data-menu-open={menuOpen}>
      <button
        type="button"
        className={styles.feedOpen}
        onClick={selecting ? onToggleSelect : onOpen}
        aria-label={selecting ? `${selected ? "Deselect" : "Select"} image: ${item.alt}` : `Open image: ${item.prompt}`}
        aria-haspopup={selecting ? undefined : "dialog"}
      >
        <Media
          media={{ kind: "image", src: item.url, alt: item.alt }}
          fill
          sizes="(max-width: 700px) 50vw, (max-width: 1100px) 34vw, 26vw"
          className={styles.feedImage}
          imageProps={REMOTE_IMAGE}
        />
      </button>
      <span className={styles.feedShade} aria-hidden="true" />

      <label className={styles.feedSelect}>
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          aria-label={`${selected ? "Deselect" : "Select"} image: ${item.alt}`}
        />
        <span aria-hidden="true">{selected && <Check size={14} strokeWidth={2.5} />}</span>
      </label>

      {item.favorite && (
        <span className={styles.feedFavoriteMark} aria-hidden="true">
          <Heart size={14} fill="currentColor" />
        </span>
      )}

      {!selecting && (
        <>
          <div className={styles.feedSide}>
            <button
              type="button"
              className={styles.feedRound}
              data-active={item.favorite}
              onClick={onFavorite}
              aria-pressed={item.favorite}
              aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
              title={item.favorite ? "Remove from favorites" : "Add to favorites"}
            >
              <Heart size={18} fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
            </button>
            <a
              className={styles.feedRound}
              href={item.url}
              onClick={download(item)}
              aria-label="Download image"
              title="Download"
            >
              <ArrowDownToLine size={18} aria-hidden="true" />
            </a>
            <CopyButton text={item.prompt} label="Copy prompt" iconOnly iconSize={17} className={styles.feedRound} />
            <TileMenu items={menu} open={menuOpen} onOpenChange={setMenuOpen} />
          </div>

          {nextSteps.length > 0 && (
            <div className={styles.feedSteps} role="group" aria-label="Continue with">
              {nextSteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  className={styles.feedStep}
                  onClick={() => onNextStep(step.id)}
                  aria-label={`${step.label}: ${step.description}`}
                  title={`${step.label}: ${step.description}`}
                >
                  <Icon name={step.icon} className="size-[18px]" />
                  <span>{step.label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </article>
  );
}

/** The "…" button and its menu. Escape, an outside click or choosing an item close it. */
function TileMenu({
  items,
  open,
  onOpenChange,
}: {
  items: readonly MenuItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) onOpenChange(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, onOpenChange]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    } else if (event.key === "Tab") {
      onOpenChange(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.feedRound}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        title="More"
        onClick={() => onOpenChange(!open)}
      >
        <Ellipsis size={18} aria-hidden="true" />
      </button>
      {open && (
        <div ref={menuRef} role="menu" aria-label="More actions" className={styles.feedMenu} onKeyDown={onKeyDown}>
          {items.map(({ label, icon: ItemIcon, run, danger }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              data-danger={danger}
              onClick={() => {
                onOpenChange(false);
                run();
              }}
            >
              <ItemIcon size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
