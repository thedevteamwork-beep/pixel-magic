"use client";

import { useState } from "react";
import type { ModelKind, PublicModel } from "@/lib/api/types";
import { costRows } from "@/lib/billing/pricing";
import { Button } from "@/ui/Button";
import { Skeleton } from "@/ui/Skeleton";
import { costSection } from "../constants";
import styles from "./main.module.css";

type CostTableProps = {
  /** `null` while loading. */
  models: PublicModel[] | null;
  failed: boolean;
  onRetry: () => void;
};

/** The price of every model, grouped by what it makes, cheapest first. */
export function CostTable({ models, failed, onRetry }: CostTableProps) {
  const [expanded, setExpanded] = useState<Partial<Record<ModelKind, boolean>>>({});

  return (
    <section className={styles.costs} aria-labelledby="costs-heading">
      <h2 id="costs-heading" className={styles.costsTitle}>
        {costSection.title}
      </h2>
      <p className={styles.costsDescription}>{costSection.description}</p>

      {failed ? (
        <div className={styles.costsError}>
          <p>Couldn&apos;t load model prices.</p>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : !models ? (
        <div role="status" aria-label="Loading model prices" className={styles.group}>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="mt-2 h-11 w-full" />
          ))}
        </div>
      ) : (
        costSection.groups.map((group) => {
          const rows = costRows(models, group.kind);
          if (rows.length === 0) return null;
          const open = expanded[group.kind] ?? false;
          const shown = open ? rows : rows.slice(0, costSection.previewRows);
          return (
            <div key={group.kind} className={styles.group}>
              <h3 className={styles.groupTitle}>{group.title}</h3>
              <ul className={styles.rows}>
                {shown.map((row) => (
                  <li key={row.key} className={styles.row}>
                    <span>{row.name}</span>
                    <span className={styles.rowCost}>{row.label}</span>
                  </li>
                ))}
              </ul>
              {rows.length > costSection.previewRows && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  aria-expanded={open}
                  onClick={() => setExpanded((e) => ({ ...e, [group.kind]: !open }))}
                >
                  {open ? "Show less" : `Show all ${rows.length}`}
                </Button>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}
