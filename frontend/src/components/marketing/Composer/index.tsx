"use client";

import { ChevronDown, PencilLine, SlidersHorizontal } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { promptLimit, referenceVideoModels } from "@/lib/marketing/api";
import { dockSpace } from "@/lib/marketing/dock";
import { imageTokenAssignments } from "@/lib/marketing/tokens";
import { useSignInToContinue } from "@/lib/auth/useAuthDialog";
import { useSignedIn } from "@/lib/auth/useSignedIn";
import { useMarketing } from "../MarketingContext";
import { useAdEstimate } from "../useAdEstimate";
import { AvatarSlot, type AvatarTarget } from "./AvatarSlot";
import { GenerateButton } from "./GenerateButton";
import { ModelMenu } from "./ModelMenu";
import { Notice } from "./Notice";
import { PresetPicker } from "./PresetPicker";
import { ProductSlot, type ProductSlotHandle, type ProductTarget } from "./ProductSlot";
import { NOTES_ID, PromptBox } from "./PromptBox";
import { AddReference, References } from "./References";
import { ReviewDialog } from "./ReviewDialog";
import { SettingsMenu } from "./SettingsMenu";
import { useOverflow } from "./useOverflow";
import styles from "./main.module.css";

export { AvatarSlot, type AvatarTarget } from "./AvatarSlot";
export { ProductSlot, type ProductSlotHandle, type ProductTarget } from "./ProductSlot";
export { NOTES_ID } from "./PromptBox";

/** A prompt being written for the Review dialog, and how to cancel it. */
type Review = { result: Promise<string>; controller: AbortController };

export type ComposerHandle = {
  /** Brings the ad's inputs forward after they are filled in: on a phone the docked bar opens as a sheet. */
  openInputs: () => void;
};

type ComposerProps = {
  /** Pinned to the bottom of the viewport (scrolled away from its place in the hero, or on My ads). */
  docked: boolean;
  ref?: Ref<ComposerHandle>;
};

/**
 * The ad composer: the notes and the photos that go into the ad, its style and settings, the product and avatar, and
 * Generate. One composer: it sits under the hero's headline and docks at the bottom of the screen when scrolled away
 * (compact there; on a phone a slim bar that opens the whole composer as a sheet).
 */
export function Composer({ docked, ref }: ComposerProps) {
  const {
    state,
    selectedModel,
    blocker,
    setPrompt,
    adaptNow,
    setSettings,
    generate,
    reviewPrompt,
    retryModels,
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
  const signedIn = useSignedIn();
  const askToSignIn = useSignInToContinue(signedIn);
  const [review, setReview] = useState<Review | null>(null);
  const [sheet, setSheet] = useState(false);
  const [announcement, setAnnouncement] = useState({ id: 0, text: "" });
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const productSlot = useRef<ProductSlotHandle>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const overflowing = useOverflow(toolbar);
  const blockerId = useId();
  const videoModels = useMemo(() => referenceVideoModels(models), [models]);
  const tokens = imageTokenAssignments(composer);
  const sheetOpen = docked && sheet;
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

  // Docked, the page keeps room at its bottom for the composer's real height.
  useEffect(() => {
    const node = card.current;
    const page = root.current?.closest("main");
    if (!docked || !node || !page || !root.current) return;
    const bottom = parseFloat(getComputedStyle(root.current).bottom) || 0;
    const observer = new ResizeObserver(() => {
      page.style.setProperty("--dock-space", `${dockSpace(node.getBoundingClientRect().height, bottom)}px`);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [docked]);

  // Leaving the studio with Review open stops the prompt job's poll; nothing was created yet.
  useEffect(() => {
    if (!review) return;
    return () => review.controller.abort();
  }, [review]);

  function startReview() {
    const controller = new AbortController();
    setReview({ controller, result: reviewPrompt(controller.signal) });
  }

  function closeReview() {
    review?.controller.abort();
    setReview(null);
  }

  // Generate without a product: open the product picker, ring the tile, and say why.
  function askForProduct() {
    productSlot.current?.ask();
    setAnnouncement((current) => ({ id: current.id + 1, text: blocker?.text ?? "" }));
  }

  const openSheet = useCallback(() => {
    setSheet(true);
    requestAnimationFrame(() => document.getElementById(NOTES_ID)?.focus());
  }, []);

  // Reuse input and Retry fill the composer from an ad. Docked, it is a slim bar on a phone, so it opens as a sheet:
  // the restored notes, product and settings are there to see, without leaving My ads.
  useImperativeHandle(ref, () => ({ openInputs: () => docked && openSheet() }), [docked, openSheet]);

  function closeSheet() {
    setSheet(false);
    requestAnimationFrame(() => expand.current?.focus());
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || !sheetOpen) return;
    if (event.target instanceof Element && event.target.closest("dialog, [role='listbox'], [role='dialog']")) return;
    event.preventDefault();
    closeSheet();
  }

  return (
    <section
      ref={root}
      className={styles.composer}
      data-docked={docked}
      data-sheet={sheetOpen}
      aria-label="Your ad"
      onKeyDown={onKeyDown}
    >
      <div className={styles.scrim} aria-hidden="true" onClick={sheetOpen ? closeSheet : undefined} />
      <div className={styles.frame}>
        <div className={styles.sheetHead}>
          <strong>Your ad</strong>
          <button type="button" className={styles.sheetDone} onClick={closeSheet}>
            Done <ChevronDown size={14} aria-hidden="true" />
          </button>
        </div>
        <div ref={card} className={styles.card}>
          <button
            ref={expand}
            type="button"
            className={styles.expand}
            aria-label="Edit your ad: notes, style and settings"
            aria-expanded={sheetOpen}
            onClick={openSheet}
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
          </button>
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
            {blocker?.kind === "unavailable" && (
              <p className={styles.unavailable} role="alert">
                {blocker.text}
                <button type="button" onClick={retryModels}>
                  Retry
                </button>
              </p>
            )}
            <div className={styles.toolbarWrap} data-overflow={overflowing}>
              <div ref={toolbar} className={styles.toolbar} role="group" aria-label="Ad settings">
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
                <span className={styles.reviewChip} title={blocker?.text ?? "Review prompt"}>
                  <button
                    type="button"
                    className={styles.iconChip}
                    disabled={Boolean(blocker) || starting}
                    aria-label="Review prompt"
                    aria-describedby={blocker ? blockerId : undefined}
                    onClick={startReview}
                  >
                    <PencilLine size={16} aria-hidden="true" />
                  </button>
                </span>
              </div>
            </div>
          </div>
          <div className={styles.side}>
            <ProductSlot ref={productSlot} target={product} size={docked ? "compact" : "small"} />
            <AvatarSlot target={avatar} size={docked ? "compact" : "small"} />
            <GenerateButton
              credits={credits}
              blocker={blocker}
              starting={starting}
              locked={signedIn !== true}
              describedBy={blockerId}
              onGenerate={() => {
                setSheet(false);
                void generate();
              }}
              onSignIn={() =>
                askToSignIn({
                  mode: "sign-up",
                  reason: "Sign in or create an account to generate your ad.",
                  resume: () => {
                    setSheet(false);
                    void generate();
                  },
                })
              }
              onNeedProduct={askForProduct}
            />
          </div>
        </div>
        <div className={styles.footer}>
          <span className={styles.hint} title={blocker?.text}>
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
          {blocker && blocker.kind !== "unavailable" && (
            <p className={styles.blocker} aria-hidden="true">
              {blocker.text}
            </p>
          )}
        </div>
      </div>
      {/* The reason Generate can't run, for its description; read out when Generate asks for the product. */}
      <span id={blockerId} className={styles.srOnly}>
        {blocker?.text}
      </span>
      <span className={styles.srOnly} aria-live="polite">
        <span key={announcement.id}>{announcement.text}</span>
      </span>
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
