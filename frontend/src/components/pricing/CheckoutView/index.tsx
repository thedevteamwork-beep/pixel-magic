"use client";

import { CheckoutEventNames, type PaddleEventData } from "@paddle/paddle-js";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import type { Plan } from "@/lib/api/billingTypes";
import { summarizeCheckout, type CheckoutSummary } from "@/lib/billing/checkoutSummary";
import { loadPaddle, PaddleUnavailableError } from "@/lib/billing/paddle";
import { finishPath, parsePlanName, parseTransactionId } from "@/lib/billing/purchase";
import { Button, ButtonWithLink } from "@/ui/Button";
import { Skeleton } from "@/ui/Skeleton";
import { InvalidLink } from "../InvalidLink";
import { OrderSummary } from "./OrderSummary";
import styles from "./main.module.css";

type Status = "loading" | "ready" | "unavailable" | "unconfigured" | "error";

/** `/checkout?_ptxn=…&plan=…`: Paddle's payment form on the left, order summary on the right. */
export function CheckoutView() {
  const params = useSearchParams();
  const transactionId = parseTransactionId(params.get("_ptxn"));
  if (!transactionId) return <InvalidLink />;
  // A new transaction starts clean: no summary or status left over from the last one.
  return <Checkout key={transactionId} transactionId={transactionId} planName={parsePlanName(params.get("plan"))} />;
}

function Checkout({ transactionId, planName }: { transactionId: string; planName: string | null }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("loading");
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  /** Bumped by "Try again" to re-run the open effect. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!planName) return;
    let current = true;
    api.get<Plan[]>("/v1/plans").then(
      (plans) => current && setPlan(plans.find((p) => p.name === planName) ?? null),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [planName]);

  // Paddle's eventCallback is fixed at init, so it calls through this ref to always reach the latest handler.
  const onEventRef = useRef<(e: PaddleEventData) => void>(() => {});
  useEffect(() => {
    onEventRef.current = (e) => {
      // Totals change on more than `checkout.updated` (a discount, a country for tax), and every event carries them.
      // An event without items keeps the last summary.
      const next = summarizeCheckout(e.data);
      if (next) setSummary(next);
      if (e.name === CheckoutEventNames.CHECKOUT_COMPLETED) {
        router.replace(finishPath(transactionId, planName));
      } else if (e.name === CheckoutEventNames.CHECKOUT_ERROR) {
        setStatus("error");
      }
    };
  }, [router, transactionId, planName]);

  /** The transaction and attempt we already opened a frame for. */
  const openedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = `${transactionId}:${attempt}`;
    let current = true;
    loadPaddle({ onEvent: (e) => onEventRef.current(e) }).then(
      (paddle) => {
        if (!current || openedRef.current === key) return;
        openedRef.current = key;
        paddle.Checkout.open({
          transactionId,
          settings: {
            displayMode: "inline",
            frameTarget: "paddle-checkout",
            frameInitialHeight: 450,
            frameStyle: "width: 100%; min-width: 312px; background-color: transparent; border: none;",
            theme: "dark",
            variant: "one-page",
          },
        });
        setStatus("ready");
      },
      (error) => {
        if (!current) return;
        if (error instanceof PaddleUnavailableError) {
          setStatus(error.reason === "config" ? "unconfigured" : "unavailable");
        } else {
          setStatus("error");
        }
      },
    );
    return () => {
      current = false;
    };
  }, [transactionId, attempt]);

  return (
    <div className={styles.checkout}>
      <header className={styles.head}>
        <h1 className={styles.heading}>Checkout</h1>
        <Link href="/pricing" className={styles.back}>
          <ArrowLeft aria-hidden="true" size={15} />
          Back to plans
        </Link>
      </header>

      <div className={styles.layout}>
        <section className={styles.pay} aria-label="Payment">
          {status === "loading" && (
            <div role="status" aria-label="Loading the payment form" className={styles.formLoading}>
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-2/3" />
              <Skeleton className="mt-2 h-12 w-full" />
            </div>
          )}
          {status === "unconfigured" && (
            <div className={styles.problem}>
              <p>Payments aren&apos;t set up yet, so this plan can&apos;t be bought right now.</p>
              <ButtonWithLink href="/pricing" variant="outline">
                Back to plans
              </ButtonWithLink>
            </div>
          )}
          {(status === "unavailable" || status === "error") && (
            <div className={styles.problem}>
              <p>
                {status === "unavailable"
                  ? "The payment form couldn't load. If you use an ad blocker, turn it off for this site and try again."
                  : "The payment form ran into a problem. Try again; you haven't been charged."}
              </p>
              <div className={styles.problemActions}>
                <Button
                  onClick={() => {
                    setStatus("loading");
                    setAttempt((n) => n + 1);
                  }}
                >
                  Try again
                </Button>
                <ButtonWithLink href="/pricing" variant="outline">
                  Back to plans
                </ButtonWithLink>
              </div>
            </div>
          )}
          {/* Paddle fills this element; it must keep the global class name. */}
          <div className={`paddle-checkout ${styles.frame}`} data-ready={status === "ready"} />
        </section>

        <OrderSummary plan={plan} summary={summary} />
      </div>
    </div>
  );
}
