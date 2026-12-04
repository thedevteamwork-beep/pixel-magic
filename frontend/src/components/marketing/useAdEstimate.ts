"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import type { PublicModel } from "@/lib/api/types";
import { adEstimateBody } from "@/lib/marketing/api";
import { SAMPLE_AD_CREDITS, isSampleModel } from "@/lib/marketing/samples";
import type { AdSettings } from "@/types/marketing";

const DEBOUNCE_MS = 250;

/**
 * The credits one ad with these settings costs, from the backend's own pricing (what the job will reserve), with
 * `uploadCount` reference photos. `null` while the price for the current settings loads, or if it couldn't. The sample
 * model has a fixed price, so nothing is asked of the backend.
 */
export function useAdEstimate(
  model: PublicModel | undefined,
  settings: AdSettings,
  uploadCount: number,
): number | null {
  const fixed = isSampleModel(model);
  const key = model && !fixed ? JSON.stringify(adEstimateBody(model, settings, uploadCount)) : "";
  const [estimate, setEstimate] = useState<{ key: string; credits: number } | null>(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .post<{ creditsPerJob: number }>("/v1/credits/estimate", JSON.parse(key), { signal: controller.signal })
        .then((result) => setEstimate({ key, credits: result.creditsPerJob }))
        // A failed estimate only hides the price; creating the job prices it again.
        .catch(() => undefined);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  if (fixed) return SAMPLE_AD_CREDITS;
  return key && estimate?.key === key ? estimate.credits : null;
}
