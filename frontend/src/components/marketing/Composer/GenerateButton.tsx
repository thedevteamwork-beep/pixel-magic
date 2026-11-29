import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/ui/Button";
import styles from "./main.module.css";

type GenerateButtonProps = {
  /** The price of one ad; hidden while it loads. */
  credits: number | null;
  /** Why it can't run now; shown as its tooltip. */
  blocker: string | null;
  /** The ad is being started (avatar copied, prompt written, job created). */
  starting: boolean;
  /** The id of the line under the bar that states the blocker. */
  describedBy?: string;
  onGenerate: () => void;
};

/** The composer's primary action, "Generate · N credits". */
export function GenerateButton({ credits, blocker, starting, describedBy, onGenerate }: GenerateButtonProps) {
  const price = credits === null ? "" : ` · ${credits} ${credits === 1 ? "credit" : "credits"}`;
  return (
    // A disabled button takes no pointer events, so the reason is the wrapper's tooltip.
    <span className={styles.hint} title={blocker ?? undefined}>
      <Button
        disabled={Boolean(blocker) || starting}
        aria-describedby={blocker ? describedBy : undefined}
        onClick={onGenerate}
      >
        {starting ? (
          <Loader2 size={15} className={styles.spin} aria-hidden="true" />
        ) : (
          <Sparkles size={15} aria-hidden="true" />
        )}
        {starting ? "Starting…" : `Generate${price}`}
      </Button>
    </span>
  );
}
