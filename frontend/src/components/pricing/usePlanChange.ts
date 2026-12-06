"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import type { PlanChangePreview, PlanChangeResult } from "@/lib/api/billingTypes";
import { billingErrorMessage } from "@/lib/billing/messages";
import { goesToCheckout, nextStep, runOnce } from "@/lib/billing/purchase";

/**
 * Moving to a plan. `start` checks what the change does: a change paid now goes straight to Paddle checkout (its
 * form shows the price, so it is the confirmation); a scheduled change or a cancel shows `preview` for the user to
 * confirm. A change that needs no payment calls `onDone` with what happened. One guard per plan, so a double click
 * sends one request.
 */
export function usePlanChange(planName: string, onDone: (message: string) => void) {
  const router = useRouter();
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [pending, setPending] = useState(false);
  /** True from the click until the checkout page opens, for the "Opening checkout…" label. */
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next keeps this page's state when the user comes back from checkout (cacheComponents hides the page rather than
  // unmounting it), so reset the label as the page is hidden.
  useLayoutEffect(() => () => setOpening(false), []);

  const { start, confirm } = useMemo(() => {
    /** Posts the change; leaves `opening` on when it moves to checkout, since the page is about to change. */
    async function apply(): Promise<void> {
      const result = await api.post<PlanChangeResult>("/v1/billing/subscription", { plan: planName });
      const step = nextStep(result, planName);
      if (step.kind === "checkout") {
        setOpening(true);
        router.push(step.path);
        return;
      }
      setPreview(null);
      onDone(step.message);
    }

    async function guarded(fn: () => Promise<void>): Promise<void> {
      setPending(true);
      setError(null);
      try {
        await fn();
      } catch (e) {
        setOpening(false);
        setError(billingErrorMessage(e));
      } finally {
        setPending(false);
      }
    }

    return {
      start: runOnce(() =>
        guarded(async () => {
          setOpening(true);
          const next = await api.get<PlanChangePreview>(
            `/v1/billing/subscription/preview?plan=${encodeURIComponent(planName)}`,
          );
          if (goesToCheckout(next)) {
            await apply();
            return;
          }
          setOpening(false);
          setPreview(next);
        }),
      ),
      confirm: runOnce(() => guarded(apply)),
    };
  }, [planName, router, onDone]);

  const back = () => {
    setPreview(null);
    setError(null);
  };

  return { preview, pending, opening, error, start, confirm, back };
}
