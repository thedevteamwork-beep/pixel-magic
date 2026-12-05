"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import type { Account, Addon, Plan } from "@/lib/api/billingTypes";
import { fetchModels } from "@/lib/api/models";
import type { PublicModel } from "@/lib/api/types";
import { useAuthDialog } from "@/lib/auth/useAuthDialog";
import { notifyCreditsChanged } from "@/lib/balance";
import { planExamples, yearlySavingsPercent } from "@/lib/billing/pricing";
import { isSupabaseEnabled } from "@/lib/env";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { Button } from "@/ui/Button";
import { CostTable } from "../CostTable";
import { exampleModels, hero } from "../constants";
import { FreeRow } from "../FreeRow";
import { ModelBar } from "../ModelBar";
import { OneTimePanel } from "../OneTimePanel";
import { PlanCard } from "../PlanCard";
import { PricingSkeleton } from "../PricingSkeleton";
import { PricingTabs, type PricingTab } from "./PricingTabs";
import styles from "./main.module.css";

type Catalog = { plans: Plan[]; addons: Addon[] };

const isFree = (plan: Plan) => Number(plan.amount) === 0;

export function PricingView() {
  const openAuth = useAuthDialog();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  /** `undefined` while we don't know yet. With Supabase off nobody can sign in, so it starts `false`. */
  const [signedIn, setSignedIn] = useState<boolean | undefined>(() => (isSupabaseEnabled() ? undefined : false));
  const [account, setAccount] = useState<Account | null>(null);
  /** `null` until the user picks one; the default then follows their plan. */
  const [pickedTab, setPickedTab] = useState<PricingTab | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [models, setModels] = useState<PublicModel[] | null>(null);
  const [modelsFailed, setModelsFailed] = useState(false);

  /** Bumped by "Try again" to re-run a load effect. */
  const [attempt, setAttempt] = useState(0);
  const [modelsAttempt, setModelsAttempt] = useState(0);

  const loadAccount = useCallback(async () => {
    try {
      setAccount(await api.get<Account>("/v1/me"));
    } catch {
      setAccount(null);
    }
  }, []);

  useEffect(() => {
    let current = true;
    Promise.all([api.get<Plan[]>("/v1/plans"), api.get<Addon[]>("/v1/addons")]).then(
      ([plans, addons]) => current && setCatalog({ plans, addons }),
      () => current && setLoadFailed(true),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  // Model prices are extra detail: plans stay usable if they fail to load.
  useEffect(() => {
    let current = true;
    fetchModels().then(
      (list) => current && setModels(list),
      () => current && setModelsFailed(true),
    );
    return () => {
      current = false;
    };
  }, [modelsAttempt]);

  useEffect(() => {
    // Supabase is off: stay signed out and make no /v1/me call.
    if (!isSupabaseEnabled()) return;
    const { data } = createSupabaseBrowserClient().auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
      if (session) void loadAccount();
      else setAccount(null);
    });
    return () => data.subscription.unsubscribe();
  }, [loadAccount]);

  const onDone = useCallback(
    (done: string) => {
      setMessage(done);
      void loadAccount();
      notifyCreditsChanged();
    },
    [loadAccount],
  );

  const costTable = (
    <CostTable
      models={models}
      failed={modelsFailed}
      onRetry={() => {
        setModelsFailed(false);
        setModelsAttempt((n) => n + 1);
      }}
    />
  );

  if (loadFailed || !catalog) {
    return (
      <div className={styles.view}>
        {loadFailed ? (
          <div className={styles.failed}>
            <p>Couldn&apos;t load prices. Check your connection and try again.</p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setLoadFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : (
          <PricingSkeleton />
        )}
        {costTable}
      </div>
    );
  }

  const freePlan = catalog.plans.find(isFree) ?? null;
  const showYearly = catalog.plans.some((p) => p.interval === "yearly" && !isFree(p));
  const showOneTime = catalog.addons.length > 0;
  const subscription = account?.subscription ?? null;
  const onPaidPlan = subscription !== null && subscription.plan !== freePlan?.name;
  const wanted = pickedTab ?? (onPaidPlan ? subscription.interval : "monthly");
  const tab: PricingTab =
    (wanted === "yearly" && !showYearly) || (wanted === "one-time" && !showOneTime) ? "monthly" : wanted;

  const paidPlans = catalog.plans
    .filter((p) => !isFree(p) && p.interval === tab)
    .sort((a, b) => a.priority - b.priority || Number(a.amount) - Number(b.amount));
  const featured = paidPlans.at(-1)?.name;

  return (
    <div className={styles.view}>
      <div className={styles.intro}>
        {signedIn === false && freePlan && (
          <p className={styles.freeLine}>
            {hero.freeLine.replace("{credits}", freePlan.credits.toLocaleString("en-US"))}{" "}
            <button
              type="button"
              className={styles.freeLink}
              onClick={() => openAuth({ reason: "Create an account to start with free credits.", next: "/pricing" })}
            >
              {hero.freeCta} ›
            </button>
          </p>
        )}
        <PricingTabs
          tab={tab}
          onChange={setPickedTab}
          showYearly={showYearly}
          showOneTime={showOneTime}
          savings={yearlySavingsPercent(catalog.plans)}
        />
      </div>

      {message && (
        <p role="status" className={styles.message}>
          {message}
        </p>
      )}

      <div className={styles.plans}>
        {tab === "one-time" ? (
          <OneTimePanel addons={catalog.addons} models={models} signedIn={Boolean(signedIn)} />
        ) : (
          <ul className={styles.cards}>
            {paidPlans.map((plan) => (
              <PlanCard
                key={plan.name}
                plan={plan}
                plans={catalog.plans}
                account={account}
                signedIn={Boolean(signedIn)}
                examples={models ? planExamples(plan.credits, models, exampleModels) : []}
                featured={plan.name === featured}
                onFreePlan={subscription?.plan === freePlan?.name}
                onDone={onDone}
              />
            ))}
          </ul>
        )}
        {signedIn && freePlan && tab !== "one-time" && <FreeRow plan={freePlan} account={account} onDone={onDone} />}
        <ModelBar models={models} />
      </div>

      {costTable}
    </div>
  );
}
