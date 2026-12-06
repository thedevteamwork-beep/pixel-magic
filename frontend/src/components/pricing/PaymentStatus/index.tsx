"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import type { Account, Invoice } from "@/lib/api/billingTypes";
import { notifyCreditsChanged } from "@/lib/balance";
import { parseTransactionId } from "@/lib/billing/purchase";
import { waitForPayment, type PaymentResult } from "@/lib/billing/waitForPayment";
import { Button, ButtonWithLink } from "@/ui/Button";
import { InvalidLink } from "../InvalidLink";
import styles from "./main.module.css";

/** `/checkout/finish?txn=…`: waits for our backend to record Paddle's payment, then says what is now active. */
export function PaymentStatus() {
  const transactionId = parseTransactionId(useSearchParams().get("txn"));
  if (!transactionId) return <InvalidLink />;
  return <Status transactionId={transactionId} />;
}

function Status({ transactionId }: { transactionId: string }) {
  const [result, setResult] = useState<PaymentResult | null>(null);
  /** The account after payment, for the plan name and credits; `null` if it couldn't load. */
  const [account, setAccount] = useState<Account | null>(null);
  /** Bumped by "Check again" to restart the wait. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    waitForPayment(transactionId, {
      listInvoices: () => api.get<Invoice[]>("/v1/billing/invoices"),
      signal: controller.signal,
    }).then(
      async (outcome) => {
        if (controller.signal.aborted) return;
        if (outcome.kind === "paid") {
          notifyCreditsChanged();
          setAccount(await api.get<Account>("/v1/me").catch(() => null));
        }
        if (!controller.signal.aborted) setResult(outcome);
      },
      () => {},
    );
    return () => controller.abort();
  }, [transactionId, attempt]);

  if (!result) {
    return (
      <div className={styles.card} role="status" aria-live="polite">
        <h1 className={styles.title}>Finishing up</h1>
        <ol className={styles.steps}>
          <li data-state="done">
            <span className={styles.stepIcon}>
              <Check aria-hidden="true" size={14} />
            </span>
            Payment received by Paddle
          </li>
          <li data-state="active">
            <span className={styles.stepIcon}>
              <LoaderCircle aria-hidden="true" size={14} className={styles.spin} />
            </span>
            <span>
              Activating your purchase
              <small>
                This usually takes a few seconds. If you leave, your account page shows it once it&apos;s on.
              </small>
            </span>
          </li>
        </ol>
      </div>
    );
  }

  if (result.kind === "paid") {
    const isPlan = result.invoice.itemType === "plan";
    // The invoice only knows the plan's internal name, so without the account the heading stays general.
    const heading = !isPlan
      ? "Credits added"
      : account
        ? `You're on ${account.subscription.display}`
        : "Your plan is active";
    const credits = account?.credits.available;
    return (
      <div className={styles.card}>
        <span className={styles.badge}>
          <Check aria-hidden="true" size={30} strokeWidth={2.5} />
        </span>
        <h1 className={styles.title}>{heading}</h1>
        <p className={styles.text}>
          {credits !== undefined
            ? `${credits.toLocaleString("en-US")} credits are ready to use${isPlan ? ", and more arrive every month" : ""}.`
            : "Your credits are ready to use."}
        </p>
        <div className={styles.actions}>
          <ButtonWithLink href="/image" size="lg">
            Start creating
          </ButtonWithLink>
          <ButtonWithLink href="/account" variant="outline" size="lg">
            View account
          </ButtonWithLink>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <h1 className={styles.title}>Still confirming your payment</h1>
      <p className={styles.text}>
        Paddle has your payment. Your purchase usually turns on within a few minutes; your account page shows it as soon
        as it does.
      </p>
      <div className={styles.actions}>
        <Button
          size="lg"
          onClick={() => {
            setResult(null);
            setAttempt((n) => n + 1);
          }}
        >
          Check again
        </Button>
        <ButtonWithLink href="/account" variant="outline" size="lg">
          View account
        </ButtonWithLink>
      </div>
    </div>
  );
}
