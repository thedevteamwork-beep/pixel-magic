import { ArrowDownToLine, Heart, RefreshCw, RotateCcw, TriangleAlert, Undo2, X } from "lucide-react";
import type { CSSProperties } from "react";
import { cssAspectRatio } from "@/helpers/studio";
import { downloadResult } from "@/lib/image-generator/download";
import type { ImageResult, ImageRun, NextStep, NextStepOption } from "@/types/image-generator";
import { GenerationLoader } from "@/ui/GenerationLoader";
import { Icon } from "@/ui/Icon";
import { Media } from "@/ui/Media";
import { REMOTE_IMAGE } from "../constants";
import styles from "./main.module.css";

// The entrance stagger stops after a few cards, so a long history doesn't trickle in.
const shape = (ratio: string, index = 0) =>
  ({ "--ratio": cssAspectRatio(ratio), "--delay": `${Math.min(index, 8) * 50}ms` }) as CSSProperties;

type ImageCardProps = {
  item: ImageResult;
  index: number;
  nextSteps: readonly NextStepOption[];
  onOpen: () => void;
  onFavorite: () => void;
  onReuse: () => void;
  onRerun?: () => void;
  onNextStep: (step: NextStep) => void;
};

/** One image at its own shape; hover or focus shows its prompt and actions, a click opens it large. */
export function ImageCard({
  item,
  index,
  nextSteps,
  onOpen,
  onFavorite,
  onReuse,
  onRerun,
  onNextStep,
}: ImageCardProps) {
  return (
    <article className={styles.card} style={shape(item.aspectRatio, index)}>
      <button
        type="button"
        className={styles.open}
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-label={`Open image: ${item.alt}`}
      >
        <Media
          media={{ kind: "image", src: item.url, alt: "" }}
          fill
          plain
          sizes="(max-width: 700px) 90vw, 420px"
          imageProps={REMOTE_IMAGE}
        />
      </button>
      <button
        type="button"
        className={`${styles.favorite} ${item.favorite ? styles.isFavorite : ""}`}
        onClick={onFavorite}
        aria-pressed={item.favorite}
        aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
      >
        <Heart size={15} fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <div className={styles.overlay}>
        <p className={styles.cardPrompt}>{item.prompt}</p>
        <span className={styles.cardMeta}>
          {item.modelName} · {item.sizeLabel}
        </span>
        <div className={styles.actions}>
          <button type="button" onClick={onReuse} title="Load this prompt and its settings" aria-label="Reuse">
            <Undo2 size={15} aria-hidden="true" />
          </button>
          {onRerun && (
            <button type="button" onClick={onRerun} title="Generate again" aria-label="Generate again">
              <RefreshCw size={15} aria-hidden="true" />
            </button>
          )}
          {nextSteps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={() => onNextStep(step.id)}
              title={`${step.label}: ${step.description}`}
              aria-label={`${step.label}: ${step.description}`}
            >
              <Icon name={step.icon} className="size-[15px]" />
            </button>
          ))}
          <a
            href={item.url}
            className={styles.download}
            aria-label="Download image"
            title="Download"
            onClick={(event) => {
              // Keeps "open in new tab" working; a click saves the file under a readable name.
              event.preventDefault();
              void downloadResult(item);
            }}
          >
            <ArrowDownToLine size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

/** The loader in the shape of an image on its way. */
export function PendingCard({ run, index }: { run: ImageRun; index: number }) {
  return (
    <div
      className={`${styles.card} ${styles.pendingCard}`}
      style={shape(run.ratio, index)}
      role="status"
      aria-label={`Creating image ${index + 1} of ${run.count}: ${run.prompt}`}
    >
      <GenerationLoader />
      <span className={styles.pendingLabel}>Creating with {run.modelName}…</span>
    </div>
  );
}

export function FailedCard({
  run,
  onRetry,
  onDismiss,
}: {
  run: ImageRun;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className={`${styles.card} ${styles.failedCard}`} style={shape(run.ratio)} role="alert">
      <TriangleAlert size={22} aria-hidden="true" />
      <strong>This one didn’t come through.</strong>
      <p>{run.error ?? "Please try again."}</p>
      <span>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            <RotateCcw size={13} aria-hidden="true" />
            Try again
          </button>
        )}
        {onDismiss && (
          <button type="button" onClick={onDismiss}>
            <X size={13} aria-hidden="true" />
            Dismiss
          </button>
        )}
      </span>
    </div>
  );
}
