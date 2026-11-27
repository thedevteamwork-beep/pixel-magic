"use client";

import { useEffect } from "react";
import { useMarketing } from "../MarketingContext";
import { AvatarSlot } from "./AvatarSlot";
import { Notice } from "./Notice";
import { PresetPicker } from "./PresetPicker";
import { ProductSlot } from "./ProductSlot";
import { References } from "./References";
import styles from "./main.module.css";

/** The bar pinned under the canvas: the photos that go into the ad. */
export function Composer() {
  const { ensureAssets } = useMarketing();

  // My products and My avatars load once, when the bar first shows. A failure is shown in the pickers.
  useEffect(() => {
    void ensureAssets().catch(() => undefined);
  }, [ensureAssets]);

  return (
    <section className={styles.bar} aria-label="Your ad">
      <ProductSlot />
      <AvatarSlot />
      <References />
      <PresetPicker kind="format" />
      <PresetPicker kind="hook" />
      <PresetPicker kind="setting" />
      <Notice />
    </section>
  );
}
