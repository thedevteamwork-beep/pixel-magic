import { savingsLabel } from "@/lib/billing/pricing";
import styles from "./main.module.css";

export type PricingTab = "monthly" | "yearly" | "one-time";

type PricingTabsProps = {
  tab: PricingTab;
  onChange: (tab: PricingTab) => void;
  showYearly: boolean;
  showOneTime: boolean;
  /** Best yearly saving in whole percent, or `null` to show no saving. */
  savings: number | null;
};

/** Monthly · Yearly · One-time, as one pill. */
export function PricingTabs({ tab, onChange, showYearly, showOneTime, savings }: PricingTabsProps) {
  const tabs: { id: PricingTab; label: string; shown: boolean }[] = [
    { id: "monthly", label: "Monthly", shown: true },
    { id: "yearly", label: "Yearly", shown: showYearly },
    { id: "one-time", label: "One-time", shown: showOneTime },
  ];

  return (
    <div role="tablist" aria-label="How to pay" className={styles.tabs}>
      {tabs
        .filter((t) => t.shown)
        .map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={styles.tab}
            onClick={() => onChange(t.id)}
          >
            {t.label}
            {t.id === "yearly" && savings !== null && <span className={styles.save}>{savingsLabel(savings)}</span>}
          </button>
        ))}
    </div>
  );
}
