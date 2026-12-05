"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import type { Addon, CheckoutResult } from "@/lib/api/billingTypes";
import type { PublicModel } from "@/lib/api/types";
import { useAuthDialog } from "@/lib/auth/useAuthDialog";
import { billingErrorMessage } from "@/lib/billing/messages";
import { formatMoney } from "@/lib/billing/money";
import { perCreditLabel, planExamples } from "@/lib/billing/pricing";
import { nextStep, runOnce } from "@/lib/billing/purchase";
import { Button } from "@/ui/Button";
import { Icon } from "@/ui/Icon";
import { exampleModels } from "../constants";
import { IncludedList } from "../IncludedList";
import styles from "./main.module.css";

type OneTimePanelProps = {
  /** At least one pack. */
  addons: Addon[];
  /** `null` until model prices load. */
  models: PublicModel[] | null;
  signedIn: boolean;
};

/** Credit packs: pick one, see what it buys, pay once. */
export function OneTimePanel({ addons, models, signedIn }: OneTimePanelProps) {
  const router = useRouter();
  const openAuth = useAuthDialog();
  const packs = useMemo(() => [...addons].sort((a, b) => a.credits - b.credits), [addons]);
  const [selectedName, setSelectedName] = useState(packs[0].name);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pack = packs.find((a) => a.name === selectedName) ?? packs[0];
  const examples = models ? planExamples(pack.credits, models, exampleModels) : [];

  const buy = useMemo(
    () =>
      runOnce(async (name: string) => {
        setPending(true);
        setError(null);
        try {
          const result = await api.post<CheckoutResult>("/v1/billing/addons", { addon: name });
          const step = nextStep(result);
          if (step.kind === "checkout") router.push(step.path);
        } catch (e) {
          setError(billingErrorMessage(e));
        } finally {
          setPending(false);
        }
      }),
    [router],
  );

  return (
    <div className={styles.panel}>
      <div className={styles.choose}>
        <h3 className={styles.panelTitle}>One-time credits</h3>
        <div role="radiogroup" aria-label="Credit pack" className={styles.packs}>
          {packs.map((option) => (
            <button
              key={option.name}
              type="button"
              role="radio"
              aria-checked={option.name === pack.name}
              className={styles.pack}
              onClick={() => setSelectedName(option.name)}
            >
              <span className={styles.packName}>{option.credits.toLocaleString("en-US")} credits</span>
              <span className={styles.packRate}>{perCreditLabel(option.amount, option.credits, option.currency)}</span>
            </button>
          ))}
        </div>
        <p className={styles.total}>
          <span className={styles.totalAmount}>{formatMoney(pack.amount, pack.currency)}</span>
          <span className={styles.totalNote}>billed once</span>
        </p>
        <Button
          fullWidth
          disabled={pending}
          onClick={() =>
            signedIn
              ? void buy(pack.name)
              : openAuth({ reason: `Create an account or log in to buy ${pack.display}.`, next: "/pricing" })
          }
        >
          Buy {pack.credits.toLocaleString("en-US")} credits
        </Button>
        {error && (
          <p role="alert" className={styles.packError}>
            {error}
          </p>
        )}
      </div>

      <div className={styles.get}>
        <h3 className={styles.getTitle}>What you get</h3>
        <IncludedList />
        {examples.length > 0 && (
          <ul className={styles.getLines}>
            {examples.map((example) => (
              <li key={example.key}>
                <Icon name={exampleModels.find((m) => m.key === example.key)?.icon ?? "sparkle"} className="size-3.5" />
                {example.text}
              </li>
            ))}
          </ul>
        )}
        <ul className={styles.getLines}>
          <li>
            <Check aria-hidden="true" size={14} />
            Credits last {pack.durationDays} days
          </li>
          <li>
            <Check aria-hidden="true" size={14} />
            No renewal, use them with any plan
          </li>
        </ul>
      </div>
    </div>
  );
}
