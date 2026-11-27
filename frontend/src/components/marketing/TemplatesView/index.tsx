"use client";

import { useMemo, useState } from "react";
import { FORMAT_TABS, galleryTemplates } from "@/components/marketing/templates";
import { groupGallery } from "@/lib/marketing/gallery";
import { useMarketing } from "../MarketingContext";
import { FamilyCard } from "./FamilyCard";
import styles from "./main.module.css";

type Category = (typeof FORMAT_TABS)[number];

export function TemplatesView() {
  const { applyTemplate } = useMarketing();
  const [category, setCategory] = useState<Category>("All");

  const families = useMemo(
    () =>
      groupGallery(galleryTemplates)
        .filter((group) => category === "All" || group.category === category)
        .flatMap((group) => group.families),
    [category],
  );

  return (
    <div className={styles.view}>
      <div className={styles.categories} role="group" aria-label="Template type">
        {FORMAT_TABS.map((tab) => (
          <button key={tab} type="button" aria-pressed={category === tab} onClick={() => setCategory(tab)}>
            {tab}
          </button>
        ))}
      </div>
      <div className={styles.grid}>
        {families.map((family) => (
          <FamilyCard key={family.type} family={family} onUse={applyTemplate} />
        ))}
      </div>
    </div>
  );
}
