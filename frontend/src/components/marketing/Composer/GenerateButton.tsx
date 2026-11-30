import { Loader2, Sparkles } from "lucide-react";
import styles from "./main.module.css";

type GenerateButtonProps = {
  /** The price of one ad; hidden while it loads. */
  credits: number | null;
  /** Why it can't run now; shown as its tooltip. */
  blocker: string | null;
  /** The ad is being started (avatar copied, prompt written, job created). */
  starting: boolean;
  /** The id of the line under the composer that states the blocker. */
  describedBy?: string;
  onGenerate: () => void;
};

/** The composer's primary action: "Generate" over "✦ N credits", tall like the Image studio's. */
export function GenerateButton({ credits, blocker, starting, describedBy, onGenerate }: GenerateButtonProps) {
  const price = credits === null ? "" : `${credits} ${credits === 1 ? "credit" : "credits"}`;
  return (
    // A disabled button takes no pointer events, so the reason is the wrapper's tooltip.
    <span className={styles.generateArea} title={blocker ?? undefined}>
      <button
        type="button"
        className={styles.generate}
        disabled={Boolean(blocker) || starting}
        aria-describedby={blocker ? describedBy : undefined}
        aria-label={starting ? "Starting your ad" : price ? `Generate, ${price}` : "Generate"}
        onClick={onGenerate}
      >
        <span className={styles.generateLabel}>
          {starting && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}
          {starting ? "Starting…" : "Generate"}
        </span>
        <span className={styles.generatePrice}>
          {price && !starting && (
            <>
              <Sparkles size={12} aria-hidden="true" />
              {price}
            </>
          )}
        </span>
      </button>
    </span>
  );
}
