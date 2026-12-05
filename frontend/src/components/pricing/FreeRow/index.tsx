"use client";

import type { Account, Plan } from "@/lib/api/billingTypes";
import { Button } from "@/ui/Button";
import { ConfirmChange } from "../ConfirmChange";
import { usePlanChange } from "../usePlanChange";
import styles from "./main.module.css";

type FreeRowProps = {
  /** The Free plan. */
  plan: Plan;
  /** `null` while the account loads; the row then shows no action. */
  account: Account | null;
  onDone: (message: string) => void;
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium" });
}

/** Free, for signed-in users: where Free users see their plan and paid users cancel. */
export function FreeRow({ plan, account, onDone }: FreeRowProps) {
  const { preview, pending, error, loadPreview, confirm, back } = usePlanChange(plan.name, onDone);
  const subscription = account?.subscription ?? null;
  const isCurrent = subscription?.plan === plan.name;
  const scheduled = !isCurrent && subscription?.nextPlan === plan.name;

  return (
    <div className={styles.free}>
      <div className={styles.freeRow}>
        <p className={styles.freeText}>
          <strong>{plan.display}</strong>
          <span>{plan.credits.toLocaleString("en-US")} credits a month, every model</span>
        </p>
        {subscription &&
          (isCurrent ? (
            <span className={styles.freeStatus}>Your plan</span>
          ) : scheduled ? (
            <span className={styles.freeStatus}>Starts {formatDate(subscription.currentPeriodEnd)}</span>
          ) : (
            !preview && (
              <Button size="sm" variant="ghost" onClick={() => void loadPreview()} disabled={pending}>
                Switch to {plan.display}
              </Button>
            )
          ))}
      </div>
      {!preview && error && (
        <p role="alert" className={styles.freeError}>
          {error}
        </p>
      )}
      {preview && (
        <ConfirmChange
          preview={preview}
          pending={pending}
          error={error}
          onConfirm={() => void confirm()}
          onBack={back}
        />
      )}
    </div>
  );
}
