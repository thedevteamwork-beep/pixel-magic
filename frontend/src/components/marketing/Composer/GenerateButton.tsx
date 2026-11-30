import { Loader2, Sparkles } from "lucide-react";
import type { Blocker } from "@/lib/marketing/blockers";
import styles from "./main.module.css";

type GenerateButtonProps = {
  /** The price of one ad; hidden while it loads. */
  credits: number | null;
  /** Why it can't run now: its tooltip and description. A missing product doesn't disable it. */
  blocker: Blocker | null;
  /** The ad is being started (avatar copied, prompt written, job created). */
  starting: boolean;
  /** The id of the text that states the blocker. */
  describedBy?: string;
  onGenerate: () => void;
  /** Generate pressed without a product: point the user at the product slot. */
  onNeedProduct: () => void;
};

/**
 * The composer's primary action: "Generate" over "✦ N credits", tall like the Image studio's. It stays lime and
 * clickable while only the product is missing (a click asks for it); it is disabled, in grey, only for what a click
 * can't fix.
 */
export function GenerateButton({
  credits,
  blocker,
  starting,
  describedBy,
  onGenerate,
  onNeedProduct,
}: GenerateButtonProps) {
  const price = credits === null ? "" : `${credits} ${credits === 1 ? "credit" : "credits"}`;
  const needsProduct = blocker?.kind === "product";
  return (
    // A disabled button takes no pointer events, so the reason is the wrapper's tooltip.
    <span className={styles.generateArea} title={blocker?.text}>
      <button
        type="button"
        className={styles.generate}
        disabled={starting || (Boolean(blocker) && !needsProduct)}
        aria-describedby={blocker ? describedBy : undefined}
        aria-label={starting ? "Starting your ad" : price ? `Generate, ${price}` : "Generate"}
        onClick={needsProduct ? onNeedProduct : onGenerate}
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
