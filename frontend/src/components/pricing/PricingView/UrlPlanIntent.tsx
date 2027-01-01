"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { parsePlanName } from "@/lib/billing/purchase";

/**
 * Reads `?plan=` (left by Google sign-in) and hands it to the pricing page as the plan the user picked. Once that
 * choice is used or dropped, it takes `?plan=` out of the address so a reload doesn't repeat it. It lives apart
 * from the pricing view because reading the address makes a component render in the browser only, and the prices
 * should be in the server's HTML.
 */
export function UrlPlanIntent({ intent, onIntent }: { intent: string | null; onIntent: (plan: string) => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const taken = useRef(false);
  const plan = parsePlanName(searchParams.get("plan"));
  const hasParam = searchParams.has("plan");

  useEffect(() => {
    if (plan && !taken.current) {
      taken.current = true;
      onIntent(plan);
      return;
    }
    if (intent === null && hasParam && (taken.current || !plan)) router.replace("/pricing", { scroll: false });
  }, [plan, hasParam, intent, onIntent, router]);

  return null;
}
