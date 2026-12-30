import type { ImageResult, ImageRun, NextStep, NextStepOption } from "@/types/image-generator";
import { FailedCard, ImageCard, PendingCard } from "./FeedCards";
import styles from "./main.module.css";

type ImageFeedProps = {
  /** Every image, newest first. */
  items: readonly ImageResult[];
  /** Generations still running, or failed and not yet dismissed. */
  runs: readonly ImageRun[];
  nextSteps: readonly NextStepOption[];
  onOpen: (id: string) => void;
  onFavorite: (id: string) => void;
  onReuse: (item: ImageResult) => void;
  /** Absent while as many generations run as can at once. */
  onRerun?: (item: ImageResult) => void;
  onNextStep: (item: ImageResult, step: NextStep) => void;
  onRetryRun?: (id: string) => void;
  onDismissRun?: (id: string) => void;
};

/** The canvas's images side by side, newest first, with the ones on their way in front. */
export function ImageFeed(props: ImageFeedProps) {
  const { items, runs, nextSteps, onRetryRun, onDismissRun, onRerun } = props;
  return (
    <div className={styles.feed}>
      <div className={styles.row}>
        {runs.map((run) =>
          run.status === "failed" ? (
            <FailedCard
              key={run.id}
              run={run}
              onRetry={run.canRetry && onRetryRun ? () => onRetryRun(run.id) : undefined}
              onDismiss={onDismissRun && (() => onDismissRun(run.id))}
            />
          ) : (
            Array.from({ length: Math.max(1, run.count) }, (_, index) => (
              <PendingCard key={`${run.id}-${index}`} run={run} index={index} />
            ))
          ),
        )}
        {items.map((item, index) => (
          <ImageCard
            key={item.id}
            item={item}
            index={index}
            nextSteps={nextSteps}
            onOpen={() => props.onOpen(item.id)}
            onFavorite={() => props.onFavorite(item.id)}
            onReuse={() => props.onReuse(item)}
            onRerun={onRerun && (() => onRerun(item))}
            onNextStep={(step) => props.onNextStep(item, step)}
          />
        ))}
      </div>
    </div>
  );
}
