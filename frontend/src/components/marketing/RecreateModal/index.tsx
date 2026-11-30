"use client";

import { Loader2, RotateCcw, Sparkles, WandSparkles } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { galleryTemplates } from "@/components/marketing/templates";
import { createLatest } from "@/lib/marketing/assets";
import { applyTemplate, templateAvatar, type ComposerState } from "@/lib/marketing/composer";
import { exploreOrder } from "@/lib/marketing/explore";
import { galleryVideoUrl } from "@/lib/marketing/gallery";
import type { AdAvatar, AdProduct, GalleryTemplate } from "@/types/marketing";
import { Media } from "@/ui/Media";
import { Modal } from "@/ui/Modal";
import { AvatarSlot, ProductSlot, type AvatarTarget, type ProductTarget } from "../Composer";
import { EXPLORE_MORE_COUNT, RECREATE_EDIT_LIMIT } from "../constants";
import { useMarketing } from "../MarketingContext";
import { useAdEstimate } from "../useAdEstimate";
import { ExploreMore } from "./ExploreMore";
import styles from "./main.module.css";

type RecreateModalProps = { template: GalleryTemplate; onClose: () => void };

/** The avatar to recreate with: the template's own character until the user swaps it or removes it. */
type AvatarDraft = { kind: "template" } | { kind: "own"; avatar: AdAvatar } | { kind: "none" };

const PRODUCT_FIRST = "Add your product first.";

/**
 * Recreate a template: its preview, the user's product (required) and avatar (optional) in place of the template's,
 * and what to change. Recreate applies it all to the composer and generates. Closing without it changes nothing.
 */
export function RecreateModal({ template, onClose }: RecreateModalProps) {
  return (
    <Modal open onClose={onClose} title="Recreate template" className={styles.modal}>
      <Body template={template} onClose={onClose} />
    </Modal>
  );
}

function Body({ template: first, onClose }: RecreateModalProps) {
  const {
    state,
    products,
    avatars,
    selectedModel,
    recreateTemplate,
    addProductFromLink,
    addProductFromPhoto,
    avatarFor,
    addAvatarFromPhoto,
  } = useMarketing();
  const [template, setTemplate] = useState(first);
  // The composer's product to start with, so it never has to be added twice.
  const [productDraft, setProductDraft] = useState<AdProduct | undefined>(state.composer.product);
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState("");
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft>({ kind: "template" });
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [edit, setEdit] = useState("");
  const [requested, setRequested] = useState(false);
  const links = useRef(createLatest());
  const avatarRequests = useRef(createLatest());
  const top = useRef<HTMLDivElement>(null);
  const blockerId = useId();

  // The saved copy, so a rename shows at once; none while its deletion can still be undone.
  const product =
    productDraft && !state.hidden.includes(productDraft.projectId)
      ? (products.find((p) => p.projectId === productDraft.projectId) ?? productDraft)
      : undefined;
  const character = templateAvatar(template);
  const ownAvatar = avatarDraft.kind === "own" ? avatarDraft.avatar : undefined;
  // The template's character is offered back once the user has swapped or removed it.
  const characterOffer = avatarDraft.kind === "template" ? undefined : character;
  const avatar: ComposerState["avatar"] =
    avatarDraft.kind === "template"
      ? character
      : ownAvatar && (avatars.find((a) => a.projectId && a.projectId === ownAvatar.projectId) ?? ownAvatar);

  const familyTitle = template.templateName || template.title;
  const settings = useMemo(() => applyTemplate(state.composer, template).settings, [state.composer, template]);
  const credits = useAdEstimate(selectedModel, settings, 1 + (avatar ? 1 : 0) + state.composer.references.length);
  const price = credits === null ? "" : `${credits} ${credits === 1 ? "credit" : "credits"}`;
  const more = useMemo(
    () =>
      exploreOrder(galleryTemplates, template.category)
        .filter((item) => item.template.templateKey !== template.templateKey)
        .slice(0, EXPLORE_MORE_COUNT),
    [template],
  );

  const busy = requested && (state.recreating || state.starting);
  const blocker = linkLoading
    ? "Loading your product…"
    : !product
      ? PRODUCT_FIRST
      : avatarBusy
        ? "Getting your avatar…"
        : !selectedModel
          ? "Choose a model first."
          : !requested && (state.recreating || state.starting)
            ? "Your last ad is still starting. Try again in a moment."
            : null;

  // Once the ad has started (My ads opens), or stopped with a message on the page, the modal closes.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (busy) wasBusy.current = true;
    else if (wasBusy.current) onClose();
  }, [busy, onClose]);

  const productTarget: ProductTarget = {
    product,
    loading: linkLoading,
    error: linkError,
    pick: (picked) => {
      links.current.cancel();
      setLinkLoading(false);
      setLinkError("");
      setProductDraft(picked);
    },
    clear: () => {
      links.current.cancel();
      setLinkLoading(false);
      setProductDraft(undefined);
    },
    importLink: async (url) => {
      const token = links.current.start();
      setLinkLoading(true);
      setLinkError("");
      try {
        const imported = await addProductFromLink(url);
        if (links.current.isCurrent(token)) setProductDraft(imported);
        return true;
      } catch (error) {
        if (!links.current.isCurrent(token)) return true;
        setLinkError(error instanceof Error ? error.message : "");
        return false;
      } finally {
        if (links.current.isCurrent(token)) setLinkLoading(false);
      }
    },
    upload: async (media, name, description) => {
      const saved = await addProductFromPhoto(media, name, description);
      links.current.cancel();
      setLinkLoading(false);
      setProductDraft(saved);
    },
  };

  function placeAvatar(next: AvatarDraft) {
    avatarRequests.current.cancel();
    setAvatarBusy(false);
    setAvatarError("");
    setAvatarDraft(next);
  }

  const avatarTarget: AvatarTarget = {
    avatar,
    busy: avatarBusy,
    choose: (choice) => {
      const token = avatarRequests.current.start();
      setAvatarBusy(choice.source === "preset");
      setAvatarError("");
      avatarFor(choice).then(
        (picked) => {
          if (!avatarRequests.current.isCurrent(token)) return;
          setAvatarBusy(false);
          setAvatarDraft({ kind: "own", avatar: picked });
        },
        (error: unknown) => {
          if (!avatarRequests.current.isCurrent(token)) return;
          setAvatarBusy(false);
          setAvatarError(error instanceof Error ? error.message : "");
        },
      );
    },
    create: async (media, name, description) => {
      const saved = await addAvatarFromPhoto(media, name, description);
      placeAvatar({ kind: "own", avatar: saved });
    },
    clear: () => placeAvatar({ kind: "none" }),
    templateAvatar: characterOffer,
    restoreTemplate: () => placeAvatar({ kind: "template" }),
  };

  function recreate() {
    if (blocker || !product) return;
    setRequested(true);
    recreateTemplate(template, { product, avatar, edit });
  }

  function switchTo(next: GalleryTemplate) {
    setTemplate(next);
    top.current?.closest("dialog")?.scrollTo({ top: 0 });
  }

  return (
    <div className={styles.body}>
      <div ref={top} className={styles.top}>
        <div className={styles.preview}>
          <Media
            key={template.templateKey}
            media={{ kind: "video", src: galleryVideoUrl(template), alt: `${familyTitle} preview` }}
            fill
          />
        </div>

        <div className={styles.panel}>
          <div className={styles.intro}>
            <span className={styles.tag}>{template.category}</span>
            <h3>{familyTitle}</h3>
            {template.description && <p>{template.description}</p>}
          </div>

          <div className={styles.slots}>
            <div className={styles.slot}>
              <span className={styles.slotLabel}>Replace product</span>
              <ProductSlot target={productTarget} size="large" />
            </div>
            <div className={styles.slot}>
              <span className={styles.slotLabel}>Replace avatar</span>
              <AvatarSlot target={avatarTarget} size="large" />
              {characterOffer && !avatarBusy && (
                <button type="button" className={styles.restore} onClick={() => placeAvatar({ kind: "template" })}>
                  <RotateCcw size={12} aria-hidden="true" />
                  Use the template&apos;s avatar
                </button>
              )}
            </div>
          </div>
          {avatarError && (
            <p className={styles.error} role="alert">
              {avatarError}
            </p>
          )}

          <label className={styles.field}>
            <span className={styles.slotLabel}>Describe your edit</span>
            <span className={styles.editBox}>
              <WandSparkles size={15} aria-hidden="true" />
              <textarea
                value={edit}
                rows={4}
                maxLength={RECREATE_EDIT_LIMIT}
                placeholder="What do you want to change?"
                onChange={(event) => setEdit(event.target.value)}
              />
            </span>
          </label>

          <div className={styles.go}>
            {/* A disabled button takes no pointer events, so the reason is the wrapper's tooltip. */}
            <span className={styles.goHint} title={blocker ?? undefined}>
              <button
                type="button"
                className={styles.recreate}
                disabled={Boolean(blocker) || busy}
                aria-describedby={blocker ? blockerId : undefined}
                onClick={recreate}
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className={styles.spin} aria-hidden="true" />
                    {state.starting ? "Starting your ad…" : "Adapting to your product…"}
                  </>
                ) : (
                  <>
                    Recreate
                    {price && (
                      <span className={styles.price}>
                        <Sparkles size={13} aria-hidden="true" />
                        {price}
                      </span>
                    )}
                  </>
                )}
              </button>
            </span>
            {busy ? (
              <p className={styles.status} role="status">
                Your ad will show in My ads.
              </p>
            ) : (
              blocker && (
                <p id={blockerId} className={styles.blocker}>
                  {blocker}
                </p>
              )
            )}
          </div>
        </div>
      </div>

      <ExploreMore items={more} onPick={switchTo} />
    </div>
  );
}
