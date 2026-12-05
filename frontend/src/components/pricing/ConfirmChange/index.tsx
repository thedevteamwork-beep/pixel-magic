import type { PlanChangePreview } from "@/lib/api/billingTypes";
import { Button } from "@/ui/Button";
import styles from "./main.module.css";

type ConfirmChangeProps = {
  preview: PlanChangePreview;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onBack: () => void;
};

/** What a plan change will do and when, with Confirm and Back. */
export function ConfirmChange({ preview, pending, error, onConfirm, onBack }: ConfirmChangeProps) {
  const starts = new Date(preview.effectiveAt).toLocaleDateString("en-US", { dateStyle: "medium" });

  return (
    <div className={styles.confirm}>
      <p>{preview.description}</p>
      <p className={styles.confirmDate}>Starts {starts}</p>
      <div className={styles.confirmActions}>
        <Button size="sm" onClick={onConfirm} disabled={pending}>
          Confirm
        </Button>
        <Button size="sm" variant="outline" onClick={onBack} disabled={pending}>
          Back
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.confirmError}>
          {error}
        </p>
      )}
    </div>
  );
}
