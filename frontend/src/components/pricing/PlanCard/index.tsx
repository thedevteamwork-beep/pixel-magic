"use client";

import { useEffect } from "react";
import type { Account, Plan } from "@/lib/api/billingTypes";
import { formatMoney } from "@/lib/billing/money";
import { compareAtMonthlyAmount, formatPlanDescription, monthlyAmount, type PlanExample } from "@/lib/billing/pricing";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { ConfirmChange } from "../ConfirmChange";
import { exampleModels } from "../constants";
import { IncludedList } from "../IncludedList";
import { usePlanChange } from "../usePlanChange";
import styles from "./main.module.css";

type PlanCardProps = {
  plan: Plan;
  /** Every plan we know, to name the plan a change is scheduled for. */
  plans: Plan[];
  /** `null` when signed out or when the account hasn't loaded. */
  account: Account | null;
  signedIn: boolean;
  /** "≈ 100 Nano Banana Pro images"; empty until model prices load. */
  examples: PlanExample[];
  /** The biggest plan gets the filled button. */
  featured: boolean;
  /** Free users "Get" a plan; paid users "Switch to" one. */
  onFreePlan: boolean;
  /** Start this plan's checkout without a click: the user picked it before signing in. */
  autoStart: boolean;
  /** Called once an `autoStart` has begun, so it runs once. */
  onAutoStarted: () => void;
  /** Signed out: ask them to sign in, then carry on with this plan. */
  onSignIn: () => void;
  /** Called after a change that needs no checkout. */
  onDone: (message: string) => void;
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium" });
}

export function PlanCard({
  plan,
  plans,
  account,
  signedIn,
  examples,
  featured,
  onFreePlan,
  autoStart,
  onAutoStarted,
  onSignIn,
  onDone,
}: PlanCardProps) {
  const { preview, pending, opening, error, start, confirm, back } = usePlanChange(plan.name, onDone);

  useEffect(() => {
    if (!autoStart) return;
    onAutoStarted();
    void start();
  }, [autoStart, onAutoStarted, start]);

  const subscription = account?.subscription ?? null;
  const isCurrent = subscription?.plan === plan.name;
  const nextPlan = isCurrent && subscription?.nextPlan ? plans.find((p) => p.name === subscription.nextPlan) : null;
  const variant = featured ? "primary" : "outline";
  const compareAt = compareAtMonthlyAmount(plan);

  return (
    <li className={styles.card} data-current={isCurrent}>
      <h3 className={styles.name}>{plan.display}</h3>
      {plan.description && <p className={styles.description}>{formatPlanDescription(plan.description)}</p>}
      <p className={styles.credits}>
        <strong>{plan.credits.toLocaleString("en-US")} credits</strong>/month
      </p>
      <p className={styles.price}>
        {compareAt && <span className={styles.compareAt}>{formatMoney(compareAt, plan.currency)}</span>}
        <span className={styles.amount}>{formatMoney(monthlyAmount(plan), plan.currency)}</span>
        <span className={styles.per}>{plan.interval === "yearly" ? "/mo, billed yearly" : "/month"}</span>
      </p>
      {plan.interval === "monthly" && <p className={styles.billed}>Billed monthly</p>}

      <div className={styles.action}>
        {!signedIn ? (
          <Button fullWidth variant={variant} onClick={onSignIn}>
            Get {plan.display}
          </Button>
        ) : isCurrent ? (
          <>
            <Button fullWidth variant="outline" disabled>
              Current plan
            </Button>
            {subscription?.nextPlan && (
              <p className={styles.note}>
                Changes to {nextPlan?.display ?? subscription.nextPlan} on {formatDate(subscription.currentPeriodEnd)}.{" "}
                <a href="/account">Manage</a>
              </p>
            )}
          </>
        ) : (
          !preview && (
            <Button
              fullWidth
              variant={variant}
              onClick={() => void start()}
              disabled={pending || opening}
              aria-busy={opening}
            >
              {opening ? "Opening checkout…" : onFreePlan ? `Get ${plan.display}` : `Switch to ${plan.display}`}
            </Button>
          )
        )}
        {!preview && error && (
          <p role="alert" className={styles.error}>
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

      {examples.length > 0 && (
        <ul className={styles.examples}>
          {examples.map((example) => (
            <li key={example.key}>
              <Icon name={exampleModels.find((m) => m.key === example.key)?.icon ?? "sparkle"} className="size-3.5" />
              {example.text}
            </li>
          ))}
        </ul>
      )}

      <div className={styles.includedSlot}>
        <IncludedList />
      </div>
    </li>
  );
}
