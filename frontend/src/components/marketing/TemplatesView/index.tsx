"use client";

import { useMemo, useState } from "react";
import { FORMAT_TABS, galleryTemplates } from "@/components/marketing/templates";
import { exploreOrder, masonryColumns } from "@/lib/marketing/explore";
import type { GalleryTemplate } from "@/types/marketing";
import { CATEGORY_ICONS, TEMPLATE_TILE_RATIOS } from "../constants";
import { RecreateModal } from "../RecreateModal";
import { TemplateTile } from "./TemplateTile";
import { useColumns } from "./useColumns";
import styles from "./main.module.css";

type Category = (typeof FORMAT_TABS)[number];

/** Explore templates: category chips and a masonry of every template; a click opens Recreate. */
export function TemplatesView() {
  const [category, setCategory] = useState<Category>("All");
  const [recreating, setRecreating] = useState<GalleryTemplate | null>(null);
  const [soundKey, setSoundKey] = useState<string | null>(null);
  const columnCount = useColumns();

  const columns = useMemo(() => {
    const tiles = exploreOrder(galleryTemplates, category).map((item, index) => ({
      item,
      ratio: TEMPLATE_TILE_RATIOS[index % TEMPLATE_TILE_RATIOS.length],
    }));
    return masonryColumns(
      tiles,
      tiles.map((tile) => 1 / tile.ratio),
      columnCount,
    );
  }, [category, columnCount]);

  return (
    <section className={styles.explore} aria-labelledby="explore-templates-title">
      <div className={styles.head}>
        <h2 id="explore-templates-title">Explore templates</h2>
        <div className={styles.categories} role="group" aria-label="Template type">
          {FORMAT_TABS.map((tab) => {
            const Icon = CATEGORY_ICONS[tab];
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={category === tab}
                onClick={() => {
                  setCategory(tab);
                  setSoundKey(null);
                }}
              >
                <Icon size={14} aria-hidden="true" />
                {tab}
              </button>
            );
          })}
        </div>
      </div>
      <div className={styles.masonry}>
        {columns.map((column, index) => (
          <div key={index} className={styles.column}>
            {column.map(({ item, ratio }) => (
              <TemplateTile
                key={item.template.templateKey}
                item={item}
                ratio={ratio}
                soundOn={soundKey === item.template.templateKey}
                onToggleSound={() =>
                  setSoundKey((current) => (current === item.template.templateKey ? null : item.template.templateKey))
                }
                onOpen={() => {
                  setSoundKey(null);
                  setRecreating(item.template);
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {recreating && <RecreateModal template={recreating} onClose={() => setRecreating(null)} />}
    </section>
  );
}
