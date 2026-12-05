"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import type { PlanChangePreview, PlanChangeResult } from "@/lib/api/billingTypes";
import { billingErrorMessage } from "@/lib/billing/messages";
import { nextStep, runOnce } from "@/lib/billing/purchase";

/**
 * Moving to a plan: preview what the change does, then confirm it. Confirming goes to checkout or, for a change
 * that needs no payment, calls `onDone` with what happened. One guard per plan, so a double click sends one request.
 */
export function usePlanChange(planName: string, onDone: (message: string) => void) {
  const router = useRouter();
  const [preview, setPreview] = useState<PlanChangePreview | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPreview = useMemo(
    () =>
      runOnce(async () => {
        setPending(true);
        setError(null);
        try {
          setPreview(
            await api.get<PlanChangePreview>(`/v1/billing/subscription/preview?plan=${encodeURIComponent(planName)}`),
          );
        } catch (e) {
          setError(billingErrorMessage(e));
        } finally {
          setPending(false);
        }
      }),
    [planName],
  );

  const confirm = useMemo(
    () =>
      runOnce(async () => {
        setPending(true);
        setError(null);
        try {
          const result = await api.post<PlanChangeResult>("/v1/billing/subscription", { plan: planName });
          const step = nextStep(result);
          if (step.kind === "checkout") {
            router.push(step.path);
            return;
          }
          setPreview(null);
          onDone(step.message);
        } catch (e) {
          setError(billingErrorMessage(e));
        } finally {
          setPending(false);
        }
      }),
    [planName, router, onDone],
  );

  const back = () => {
    setPreview(null);
    setError(null);
  };

  return { preview, pending, error, loadPreview, confirm, back };
}
