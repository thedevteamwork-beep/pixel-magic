import { useCallback, useEffect, useMemo, useRef, type Dispatch } from "react";
import { api, ApiError } from "@/lib/api/client";
import { messageForError } from "@/lib/generate/messages";
import {
  avatarFromView,
  createMarketing,
  deleteMarketing,
  importProduct,
  listMarketing,
  productFromView,
  updateMarketing,
} from "@/lib/marketing/api";
import { createLatest } from "@/lib/marketing/assets";
import { sampleProduct } from "@/lib/marketing/samples";
import type { PickedMedia } from "@/lib/media-library/api";
import { uploadFromUrl } from "@/lib/media-library/files";
import type { AdProduct, MarketingProjectType } from "@/types/marketing";
import type { Action, AvatarChoice, SavedAvatar } from "./index";

const SAMPLE_IMPORT_MS = 800;
const UNDO_MS = 5000;
const IMPORT_FAILED = "Couldn't load this product. Upload a photo instead.";
const AVATAR_FAILED = "Couldn't use this avatar. Upload one instead.";
const REMOVE_FAILED = "Couldn't remove it. Try again.";

type Pending = { timer: ReturnType<typeof setTimeout>; run: () => Promise<void> };

/** A saved item is not in the backend while sample mode is on. */
let sampleCount = 0;
export const sampleId = () => `sample-${(sampleCount += 1)}`;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** The product and avatar actions of the Marketing Studio. All are stable, so they never restart a child effect. */
export function useAssetActions(dispatch: Dispatch<Action>, sample: boolean) {
  const assets = useRef<Promise<void> | null>(null);
  const productImports = useRef(createLatest());
  const avatarRequests = useRef(createLatest());
  const pending = useRef(new Map<string, Pending>());

  // A removal still waiting out its Undo is sent when the studio closes.
  useEffect(() => {
    const waiting = pending.current;
    return () => {
      for (const { timer, run } of waiting.values()) {
        clearTimeout(timer);
        void run();
      }
      waiting.clear();
    };
  }, []);

  const notify = useCallback(
    (text: string, action?: { label: string; run: () => void }) => dispatch({ type: "notice", text, action }),
    [dispatch],
  );

  /** Loads the first page of the user's products and avatars once; a failed load can be asked for again. */
  const ensureAssets = useCallback((): Promise<void> => {
    if (assets.current) return assets.current;
    dispatch({ type: "assets-loading" });
    if (sample) {
      dispatch({ type: "assets-loaded", products: [], avatars: [] });
      return (assets.current = Promise.resolve());
    }
    const load = Promise.all([listMarketing(api, "marketing-product"), listMarketing(api, "marketing-avatar")]).then(
      ([products, avatars]) => {
        dispatch({
          type: "assets-loaded",
          products: products.projects.flatMap((v) => productFromView(v) ?? []),
          avatars: avatars.projects.flatMap((v) => avatarFromView(v) ?? []),
        });
      },
      (error: unknown) => {
        assets.current = null;
        dispatch({ type: "assets-failed" });
        throw error;
      },
    );
    return (assets.current = load);
  }, [dispatch, sample]);

  /** Something else fills the product slot: a link still loading must not replace it, and its spinner goes. */
  const takeSlot = useCallback(() => {
    productImports.current.cancel();
    dispatch({ type: "product-loading", loading: false });
  }, [dispatch]);

  const pickProduct = useCallback(
    (product: AdProduct) => {
      takeSlot();
      dispatch({ type: "product", product });
    },
    [dispatch, takeSlot],
  );

  const clearProduct = useCallback(() => {
    takeSlot();
    dispatch({ type: "product" });
  }, [dispatch, takeSlot]);

  /** Reads a product from a link. False when it failed, so the picker can open with the message and the upload option. */
  const importProductLink = useCallback(
    async (url: string): Promise<boolean> => {
      const token = productImports.current.start();
      dispatch({ type: "product-loading", loading: true });
      try {
        let product: AdProduct;
        if (sample) {
          await wait(SAMPLE_IMPORT_MS);
          product = sampleProduct(url);
        } else {
          product = await importProduct(api, url);
        }
        if (!productImports.current.isCurrent(token)) return true;
        dispatch({ type: "product-loading", loading: false });
        dispatch({ type: "product-saved", product, use: true });
        return true;
      } catch (error) {
        if (!productImports.current.isCurrent(token)) return true;
        const message = error instanceof ApiError && error.status === 422 ? IMPORT_FAILED : messageForError(error);
        dispatch({ type: "product-loading", loading: false, error: message });
        return false;
      }
    },
    [dispatch, sample],
  );

  /** Saves a project and returns its view. Throws a message the dialog can show. */
  const save = useCallback(
    async (type: MarketingProjectType, name: string, data: Record<string, unknown>, id?: string) => {
      return id ? updateMarketing(api, id, { title: name, data }) : createMarketing(api, type, name, data);
    },
    [],
  );

  const uploadProduct = useCallback(
    async (media: PickedMedia, name: string, description: string): Promise<void> => {
      if (!media.uploadId) throw new Error("This photo isn't ready. Choose it again.");
      takeSlot();
      if (sample) {
        const product: AdProduct = {
          projectId: sampleId(),
          uploadId: media.uploadId,
          url: media.url,
          name,
          ...(description && { description }),
        };
        dispatch({ type: "product-saved", product, use: true });
        return;
      }
      const view = await save("marketing-product", name, { uploadId: media.uploadId, description });
      const product = productFromView(view);
      if (!product) throw new Error("Couldn't save this product. Try again.");
      dispatch({ type: "product-saved", product, use: true });
    },
    [dispatch, sample, save, takeSlot],
  );

  const editProduct = useCallback(
    async (product: AdProduct, name: string, description: string): Promise<void> => {
      const next: AdProduct = { ...product, name, description: description || undefined };
      if (!sample) {
        const data: Record<string, unknown> = { uploadId: product.uploadId, description };
        if (product.sourceUrl) data.sourceUrl = product.sourceUrl;
        const saved = productFromView(await save("marketing-product", name, data, product.projectId));
        if (!saved) throw new Error("Couldn't save this product. Try again.");
        dispatch({ type: "product-saved", product: saved, use: false });
        return;
      }
      dispatch({ type: "product-saved", product: next, use: false });
    },
    [dispatch, sample, save],
  );

  /** Hides the item at once and deletes it after the Undo time. */
  const removeLater = useCallback(
    (id: string, text: string) => {
      dispatch({ type: "hide", id });
      const run = async () => {
        pending.current.delete(id);
        if (!sample) {
          try {
            await deleteMarketing(api, id);
          } catch {
            dispatch({ type: "unhide", id });
            notify(REMOVE_FAILED);
            return;
          }
        }
        dispatch({ type: "forget", id });
      };
      const timer = setTimeout(() => void run(), UNDO_MS);
      pending.current.set(id, { timer, run });
      notify(text, {
        label: "Undo",
        run: () => {
          const waiting = pending.current.get(id);
          if (!waiting) return;
          clearTimeout(waiting.timer);
          pending.current.delete(id);
          dispatch({ type: "unhide", id });
        },
      });
    },
    [dispatch, notify, sample],
  );

  const removeProduct = useCallback(
    (product: AdProduct) => removeLater(product.projectId, "Product removed."),
    [removeLater],
  );

  const clearAvatar = useCallback(() => {
    avatarRequests.current.cancel();
    dispatch({ type: "avatar-busy", busy: false });
    dispatch({ type: "avatar" });
  }, [dispatch]);

  const pickAvatar = useCallback(
    async (choice: AvatarChoice): Promise<void> => {
      const token = avatarRequests.current.start();
      const fail = () => {
        dispatch({ type: "avatar-busy", busy: false });
        dispatch({ type: "avatar" });
        notify(AVATAR_FAILED);
      };
      if (choice.source === "saved") {
        dispatch({ type: "avatar-busy", busy: false });
        dispatch({ type: "avatar", avatar: choice.avatar });
        return;
      }
      if (choice.source === "influencer") {
        const { media } = choice;
        if (!media.uploadId) return fail();
        dispatch({ type: "avatar-busy", busy: false });
        dispatch({
          type: "avatar",
          avatar: { url: media.url, name: media.name, uploadId: media.uploadId, source: "influencer" },
        });
        return;
      }
      const { preset } = choice;
      dispatch({ type: "avatar-busy", busy: true });
      try {
        const uploadId = sample ? "sample-upload" : await uploadFromUrl(preset.url, `${preset.name}.jpg`);
        if (!avatarRequests.current.isCurrent(token)) return;
        dispatch({ type: "avatar-busy", busy: false });
        dispatch({ type: "avatar", avatar: { url: preset.url, name: preset.name, uploadId, source: "preset" } });
      } catch {
        if (avatarRequests.current.isCurrent(token)) fail();
      }
    },
    [dispatch, notify, sample],
  );

  const createAvatar = useCallback(
    async (media: PickedMedia, name: string, description: string): Promise<void> => {
      if (!media.uploadId) throw new Error("This photo isn't ready. Choose it again.");
      avatarRequests.current.cancel();
      dispatch({ type: "avatar-busy", busy: false });
      if (sample) {
        const avatar: SavedAvatar = {
          projectId: sampleId(),
          uploadId: media.uploadId,
          url: media.url,
          name,
          source: "upload",
          ...(description && { description }),
        };
        dispatch({ type: "avatar-saved", avatar, use: true });
        return;
      }
      const view = await save("marketing-avatar", name, { uploadId: media.uploadId, description });
      const avatar = avatarFromView(view);
      if (!avatar?.projectId) throw new Error("Couldn't save this avatar. Try again.");
      dispatch({ type: "avatar-saved", avatar: { ...avatar, projectId: avatar.projectId }, use: true });
    },
    [dispatch, sample, save],
  );

  const editAvatar = useCallback(
    async (avatar: SavedAvatar, name: string, description: string): Promise<void> => {
      if (sample) {
        dispatch({
          type: "avatar-saved",
          avatar: { ...avatar, name, description: description || undefined },
          use: false,
        });
        return;
      }
      const saved = avatarFromView(
        await save("marketing-avatar", name, { uploadId: avatar.uploadId, description }, avatar.projectId),
      );
      if (!saved?.projectId) throw new Error("Couldn't save this avatar. Try again.");
      dispatch({ type: "avatar-saved", avatar: { ...saved, projectId: saved.projectId }, use: false });
    },
    [dispatch, sample, save],
  );

  const removeAvatar = useCallback(
    (avatar: SavedAvatar) => removeLater(avatar.projectId, "Avatar removed."),
    [removeLater],
  );

  const addReference = useCallback(
    (media: PickedMedia) =>
      dispatch({
        type: "add-reference",
        reference: { url: media.url, name: media.name, ...(media.uploadId && { uploadId: media.uploadId }) },
      }),
    [dispatch],
  );

  const removeReference = useCallback((index: number) => dispatch({ type: "remove-reference", index }), [dispatch]);

  return useMemo(
    () => ({
      ensureAssets,
      pickProduct,
      clearProduct,
      importProductLink,
      uploadProduct,
      editProduct,
      removeProduct,
      pickAvatar,
      clearAvatar,
      createAvatar,
      editAvatar,
      removeAvatar,
      removeLater,
      addReference,
      removeReference,
    }),
    [
      ensureAssets,
      pickProduct,
      clearProduct,
      importProductLink,
      uploadProduct,
      editProduct,
      removeProduct,
      pickAvatar,
      clearAvatar,
      createAvatar,
      editAvatar,
      removeAvatar,
      removeLater,
      addReference,
      removeReference,
    ],
  );
}
