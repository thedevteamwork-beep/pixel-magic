"use client";

import { ArrowDownToLine, ChevronLeft, ChevronRight, Heart, ImagePlus } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { ratioValue } from "@/lib/image-generator/details";
import { downloadResult } from "@/lib/image-generator/download";
import type { ImageResult, NextStep, NextStepOption, StudioModel } from "@/types/image-generator";
import { IconButton, iconButtonClasses } from "@/ui/IconButton";
import { Media } from "@/ui/Media";
import { Modal } from "@/ui/Modal";
import { REMOTE_IMAGE } from "../constants";
import { ResultDetails } from "./ResultDetails";
import styles from "./main.module.css";

type ImageViewerProps = {
  /** The images the arrows step through, in order. */
  items: readonly ImageResult[];
  activeId: string | null;
  models?: readonly StudioModel[];
  nextSteps: readonly NextStepOption[];
  onNavigate: (id: string) => void;
  onClose: () => void;
  onFavorite: (id: string) => void;
  onRerun?: (item: ImageResult) => void;
  onReuse: (item: ImageResult) => void;
  onNextStep: (item: ImageResult, step: NextStep) => void;
  /** Absent when the selected model takes no reference images. */
  onReference?: (item: ImageResult) => void;
  onDelete: (id: string) => void;
};

/** An image large, with what made it and what to do next beside it. ← and → step through `items`. */
export function ImageViewer(props: ImageViewerProps) {
  const { items, activeId, onClose } = props;
  const index = items.findIndex((item) => item.id === activeId);
  const item = index >= 0 ? items[index] : null;
  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title={item ? `Image ${index + 1} of ${items.length}` : "Image"}
      closeLabel="Close"
      className={styles.dialog}
    >
      {item && <Viewer {...props} item={item} index={index} />}
    </Modal>
  );
}

function Viewer({
  items,
  item,
  index,
  models,
  nextSteps,
  onNavigate,
  onClose,
  onFavorite,
  onRerun,
  onReuse,
  onNextStep,
  onReference,
  onDelete,
}: ImageViewerProps & { item: ImageResult; index: number }) {
  const previous = items[index - 1];
  const next = items[index + 1];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : undefined;
      if (!target || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
      event.preventDefault();
      onNavigate(target.id);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [previous, next, onNavigate]);

  // Acting on the image happens back in the studio (the composer, a new run, another studio).
  const thenClose = (action: () => void) => () => {
    action();
    onClose();
  };

  function remove() {
    const neighbor = next ?? previous;
    if (neighbor) onNavigate(neighbor.id);
    else onClose();
    onDelete(item.id);
  }

  return (
    <div className={styles.layout}>
      <figure className={styles.stage} aria-label="Selected image">
        <div className={styles.ambient} aria-hidden="true">
          <Media
            media={{ kind: "image", src: item.url, alt: "" }}
            fill
            plain
            eager
            sizes="160px"
            imageProps={REMOTE_IMAGE}
          />
        </div>
        <ViewerImage key={item.id} item={item} />
        {previous && (
          <IconButton
            variant="glass"
            size="lg"
            label="Previous image"
            className={`${styles.step} ${styles.stepPrevious}`}
            onClick={() => onNavigate(previous.id)}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </IconButton>
        )}
        {next && (
          <IconButton
            variant="glass"
            size="lg"
            label="Next image"
            className={`${styles.step} ${styles.stepNext}`}
            onClick={() => onNavigate(next.id)}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </IconButton>
        )}
        <div className={styles.toolbar} role="toolbar" aria-label="Image actions">
          <IconButton
            variant="onMedia"
            label={item.favorite ? "Remove from favorites" : "Add to favorites"}
            pressed={item.favorite}
            onClick={() => onFavorite(item.id)}
          >
            <Heart size={17} fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
          </IconButton>
          <a
            href={item.url}
            className={iconButtonClasses({ variant: "onMedia" })}
            aria-label="Download image"
            title="Download image"
            onClick={(event) => {
              // Keeps "open in new tab" working; a click saves the file under a readable name.
              event.preventDefault();
              void downloadResult(item);
            }}
          >
            <ArrowDownToLine size={17} aria-hidden="true" />
          </a>
          {onReference && (
            <IconButton variant="onMedia" label="Use as reference" onClick={thenClose(() => onReference(item))}>
              <ImagePlus size={17} aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </figure>
      <ResultDetails
        item={item}
        model={models?.find((model) => model.key === item.model)}
        nextSteps={nextSteps}
        onRerun={onRerun && thenClose(() => onRerun(item))}
        onReuse={thenClose(() => onReuse(item))}
        onNextStep={(step) => thenClose(() => onNextStep(item, step))()}
        onDelete={remove}
      />
    </div>
  );
}

/** Sized to the image's real shape once it loads; keyed by result, so each image starts from its own ratio. */
function ViewerImage({ item }: { item: ImageResult }) {
  const [ratio, setRatio] = useState(() => ratioValue(item.aspectRatio));
  return (
    <div className={styles.frame} style={{ "--ratio": ratio } as CSSProperties}>
      <Media
        media={{ kind: "image", src: item.url, alt: item.alt }}
        fill
        eager
        sizes="(max-width: 900px) 92vw, 860px"
        imageProps={{
          ...REMOTE_IMAGE,
          onLoad: (event) => {
            const image = event.currentTarget;
            if (image.naturalWidth && image.naturalHeight) setRatio(image.naturalWidth / image.naturalHeight);
          },
        }}
      />
    </div>
  );
}
