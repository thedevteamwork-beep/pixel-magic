"use client";

import { PencilLine } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { promptLimit, referenceVideoModels } from "@/lib/marketing/api";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import { useMarketing } from "../MarketingContext";
import { useAdEstimate } from "../useAdEstimate";
import { AvatarSlot, type AvatarTarget } from "./AvatarSlot";
import { GenerateButton } from "./GenerateButton";
import { ModelMenu } from "./ModelMenu";
import { Notice } from "./Notice";
import { PresetPicker } from "./PresetPicker";
import { ProductSlot, type ProductTarget } from "./ProductSlot";
import { PromptBox } from "./PromptBox";
import { AddReference, References } from "./References";
import { ReviewDialog } from "./ReviewDialog";
import { SettingsMenu } from "./SettingsMenu";
import styles from "./main.module.css";

export { AvatarSlot, type AvatarTarget } from "./AvatarSlot";
export { ProductSlot, type ProductTarget } from "./ProductSlot";

/** A prompt being written for the Review dialog, and how to cancel it. */
type Review = { result: Promise<string>; controller: AbortController };

type ComposerProps = {
  /** Pinned to the bottom of the viewport (scrolled away from its place in the hero, or on My ads). */
  docked: boolean;
};

/**
 * The ad composer: the notes and the photos that go into the ad, its style and settings, the product and avatar, and
 * Generate. One composer: it sits under the hero's headline and docks at the bottom of the screen when scrolled away.
 */
export function Composer({ docked }: ComposerProps) {
  const {
    state,
    ensureAssets,
    selectedModel,
    blocker,
    setPrompt,
    adaptNow,
    setSettings,
    generate,
    reviewPrompt,
    pickProduct,
    clearProduct,
    importProductLink,
    uploadProduct,
    pickAvatar,
    clearAvatar,
    createAvatar,
    templateAvatarOffer,
    restoreTemplateAvatar,
  } = useMarketing();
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

  const product: ProductTarget = {
    product: composer.product,
    loading: state.productLoading,
    error: state.productError,
    pick: pickProduct,
    clear: clearProduct,
    importLink: importProductLink,
    upload: uploadProduct,
  };
  const avatar: AvatarTarget = {
    avatar: composer.avatar,
    busy: state.avatarBusy,
    choose: (choice) => void pickAvatar(choice),
    create: createAvatar,
    clear: clearAvatar,
    templateAvatar: templateAvatarOffer,
    restoreTemplate: restoreTemplateAvatar,
  };

  // My products and My avatars load once, when the composer first shows. A failure is shown in the pickers.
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
    <section className={styles.composer} data-docked={docked} aria-label="Your ad">
      <div className={styles.card}>
        <div className={styles.main}>
          <References />
          <PromptBox
            value={composer.userPrompt}
            tokens={tokens}
            adapting={adapting}
            canAdapt={Boolean(composer.baseline && composer.product)}
            onChange={setPrompt}
            onAdapt={adaptNow}
          />
          <div className={styles.toolbar} role="group" aria-label="Ad settings">
            <AddReference />
            <PresetPicker kind="format" />
            <PresetPicker kind="hook" />
            <PresetPicker kind="setting" />
            <ModelMenu
              models={videoModels}
              value={composer.settings.modelKey}
              onChange={(modelKey) => setSettings({ modelKey })}
            />
            {selectedModel && (
              <SettingsMenu model={selectedModel} settings={composer.settings} onChange={setSettings} />
            )}
          </div>
        </div>
        <div className={styles.side}>
          <ProductSlot target={product} />
          <AvatarSlot target={avatar} />
          <GenerateButton
            credits={credits}
            blocker={blocker}
            starting={starting}
            describedBy={blockerId}
            onGenerate={() => void generate()}
          />
        </div>
      </div>
      <div className={styles.footer}>
        <span className={styles.hint} title={blocker ?? undefined}>
          <button
            type="button"
            className={styles.reviewButton}
            disabled={Boolean(blocker) || starting}
            aria-describedby={blocker ? blockerId : undefined}
            onClick={startReview}
          >
            <PencilLine size={14} aria-hidden="true" />
            Review prompt
          </button>
        </span>
        {blocker && (
          <p id={blockerId} className={styles.blocker}>
            {blocker}
          </p>
        )}
      </div>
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
