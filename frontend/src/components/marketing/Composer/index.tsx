"use client";

import { PencilLine } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { promptLimit, referenceVideoModels } from "@/lib/marketing/api";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import { Button } from "@/ui/Button";
import { useMarketing } from "../MarketingContext";
import { useAdEstimate } from "../useAdEstimate";
import { AvatarSlot } from "./AvatarSlot";
import { GenerateButton } from "./GenerateButton";
import { ModelMenu } from "./ModelMenu";
import { Notice } from "./Notice";
import { PresetPicker } from "./PresetPicker";
import { ProductSlot } from "./ProductSlot";
import { PromptBox } from "./PromptBox";
import { References } from "./References";
import { ReviewDialog } from "./ReviewDialog";
import { SettingsMenu } from "./SettingsMenu";
import styles from "./main.module.css";

/** A prompt being written for the Review dialog, and how to cancel it. */
type Review = { result: Promise<string>; controller: AbortController };

/** The bar pinned under the canvas: the photos and notes that go into the ad, its settings, and Generate. */
export function Composer() {
  const { state, ensureAssets, selectedModel, blocker, setPrompt, adaptNow, setSettings, generate, reviewPrompt } =
    useMarketing();
  const { composer, models, adapting, starting } = state;
  const [review, setReview] = useState<Review | null>(null);
  const blockerId = useId();
  const videoModels = useMemo(() => referenceVideoModels(models), [models]);
  const tokens = imageTokenAssignments(composer);
  // What Generate sends: the product, the avatar and the references.
  const credits = useAdEstimate(
    selectedModel,
    composer.settings,
    1 + (composer.avatar ? 1 : 0) + composer.references.length,
  );

  // My products and My avatars load once, when the bar first shows. A failure is shown in the pickers.
  useEffect(() => {
    void ensureAssets().catch(() => undefined);
  }, [ensureAssets]);

  function startReview() {
    const controller = new AbortController();
    setReview({ controller, result: reviewPrompt(controller.signal) });
  }

  function closeReview() {
    review?.controller.abort();
    setReview(null);
  }

  return (
    <section className={styles.bar} aria-label="Your ad">
      <div className={styles.barRow}>
        <ProductSlot />
        <AvatarSlot />
        <References />
        <PromptBox
          value={composer.userPrompt}
          tokens={tokens}
          adapting={adapting}
          canAdapt={Boolean(composer.baseline && composer.product)}
          onChange={setPrompt}
          onAdapt={adaptNow}
        />
      </div>
      <div className={styles.barRow}>
        <PresetPicker kind="format" />
        <PresetPicker kind="hook" />
        <PresetPicker kind="setting" />
        <ModelMenu
          models={videoModels}
          value={composer.settings.modelKey}
          onChange={(modelKey) => setSettings({ modelKey })}
        />
        {selectedModel && <SettingsMenu model={selectedModel} settings={composer.settings} onChange={setSettings} />}
        <div className={styles.go}>
          <span className={styles.hint} title={blocker ?? undefined}>
            <Button
              variant="secondary"
              disabled={Boolean(blocker) || starting}
              aria-describedby={blocker ? blockerId : undefined}
              onClick={startReview}
            >
              <PencilLine size={15} aria-hidden="true" />
              Review prompt
            </Button>
          </span>
          <GenerateButton
            credits={credits}
            blocker={blocker}
            starting={starting}
            describedBy={blockerId}
            onGenerate={() => void generate()}
          />
        </div>
      </div>
      {blocker && (
        <p id={blockerId} className={styles.blocker}>
          {blocker}
        </p>
      )}
      {review && selectedModel && (
        <ReviewDialog
          result={review.result}
          limit={promptLimit(selectedModel)}
          credits={credits}
          onRetry={startReview}
          onCancel={closeReview}
          onGenerate={(prompt) => {
            setReview(null);
            void generate(prompt);
          }}
        />
      )}
      <Notice />
    </section>
  );
}
