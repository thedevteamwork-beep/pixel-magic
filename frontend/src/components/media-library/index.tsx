"use client";

import { ArrowDownUp } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import beautyPortrait from "@/assets/images/ai-influencer/templates/beauty.jpg";
import fashionPortrait from "@/assets/images/ai-influencer/templates/fashion.jpg";
import luxuryPortrait from "@/assets/images/ai-influencer/templates/luxury.jpg";
import streetwearPortrait from "@/assets/images/ai-influencer/templates/streetwear.jpg";
import { api } from "@/lib/api/client";
import { listInfluencerProjects } from "@/lib/ai-influencer/projects";
import { imageFileError, uploadImage } from "@/lib/ai-influencer/upload";
import { messageForError } from "@/lib/generate/messages";
import {
  listGenerationItems,
  listUploadItems,
  pickItem,
  type LibraryItem,
  type LibraryPage,
  type LibraryQuery,
  type PickedMedia,
} from "@/lib/media-library/api";
import { visibleParts } from "@/lib/media-library/view";
import { Button } from "@/ui/Button";
import { Modal } from "@/ui/Modal";
import { OptionMenu } from "@/ui/OptionMenu";
import { Skeleton } from "@/ui/Skeleton";
import { MediaGrid } from "./MediaGrid";
import styles from "./main.module.css";

type Tab = { id: string; label: string; load: (q: LibraryQuery) => Promise<LibraryPage> };

type MediaLibraryProps = {
  open: boolean;
  title?: string;
  /** Tabs of the caller's own, after the three standard ones. */
  extraTabs?: Tab[];
  onPick: (media: PickedMedia) => void;
  onClose: () => void;
};

const NO_TABS: Tab[] = [];
const PICK_ERROR = "Couldn't use this image. Try another.";
const MAX_NAME_PAGES = 5;

/** Influencer names by project id, for naming portraits. A failure leaves the names out. */
async function loadInfluencerNames(): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  try {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_NAME_PAGES; page += 1) {
      const list = await listInfluencerProjects(api, cursor);
      for (const project of list.projects) names.set(project.projectId, project.title);
      if (!list.nextCursor) break;
      cursor = list.nextCursor;
    }
  } catch {
    // Portraits are still listed, as "Generated image".
  }
  return names;
}

type EmptyState = {
  text: string;
  /** A promo card with a headline, two portraits and a button, instead of a plain line. */
  promo?: { title: string; href: string; cta: string; images: [typeof fashionPortrait, typeof fashionPortrait] };
};

const emptyText: Record<string, EmptyState> = {
  uploads: { text: "No uploads yet." },
  influencer: {
    text: "No influencers yet.",
    promo: {
      title: "Your influencers will show up here",
      href: "/influencer",
      cta: "Create your own AI influencer",
      images: [fashionPortrait, streetwearPortrait],
    },
  },
  generations: {
    text: "No generated images yet.",
    promo: {
      title: "Make your first image",
      href: "/image",
      cta: "Generate an image",
      images: [beautyPortrait, luxuryPortrait],
    },
  },
};

/** One modal to pick a photo from past uploads, AI influencer portraits or generated images, or to upload a new one. */
export function MediaLibrary({ open, title = "Choose a photo", ...rest }: MediaLibraryProps) {
  return (
    <Modal open={open} onClose={rest.onClose} title={title} className={styles.modal}>
      <LibraryBody {...rest} />
    </Modal>
  );
}

function LibraryBody({ extraTabs = NO_TABS, onPick, onClose }: Omit<MediaLibraryProps, "open" | "title">) {
  // Influencer names are fetched once, the first time the tab needs them.
  const [getNames] = useState(() => {
    let names: Promise<Map<string, string>> | undefined;
    return () => (names ??= loadInfluencerNames());
  });
  const tabs = useMemo<Tab[]>(
    () => [
      { id: "uploads", label: "Uploads", load: (q) => listUploadItems(api, q) },
      {
        id: "influencer",
        label: "AI Influencer",
        load: async (q) => {
          return listGenerationItems(api, q, { projectType: "ai-influencer", names: await getNames() });
        },
      },
      { id: "generations", label: "Generations", load: (q) => listGenerationItems(api, q) },
      ...extraTabs,
    ],
    [extraTabs, getNames],
  );

  const [tabId, setTabId] = useState(tabs[0].id);
  const [range, setRange] = useState<LibraryQuery["range"]>("recent");
  const [order, setOrder] = useState<LibraryQuery["order"]>("desc");
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Changing the range or sort keeps what is on screen (dimmed) until the new list arrives.
  const [refreshing, setRefreshing] = useState(false);
  const [pickingKey, setPickingKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef(0);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const tab = tabs.find((candidate) => candidate.id === tabId) ?? tabs[0];
  const busy = pickingKey !== null || uploading;

  // The latest loader, so a caller passing new tab objects each render doesn't restart the list.
  const load = useRef(tab.load);
  useEffect(() => {
    load.current = tab.load;
  });

  // Changing the tab, range or order, or pressing Retry, starts the list again.
  const tabKey = tab.id;
  useEffect(() => {
    const id = ++request.current;
    void (async () => {
      try {
        const page = await load.current({ range, order });
        if (id !== request.current) return;
        setItems(page.items);
        setNextCursor(page.nextCursor);
        setStatus("ready");
        setRefreshing(false);
      } catch {
        if (id === request.current) {
          setStatus("error");
          setRefreshing(false);
        }
      }
    })();
  }, [tabKey, range, order, attempt]);

  /** `keep`: leave the current list in place while the new one loads (range and sort), instead of blanking it. */
  function change(reset: () => void, keep = false) {
    reset();
    setMessage("");
    if (keep && status === "ready") {
      setRefreshing(true);
      return;
    }
    setStatus("loading");
    setItems([]);
    setNextCursor(null);
  }

  async function loadMore() {
    if (!nextCursor || loadingMore) return;
    const id = request.current;
    setLoadingMore(true);
    try {
      const page = await tab.load({ range, order, cursor: nextCursor });
      if (id !== request.current) return;
      setItems((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch {
      if (id === request.current) setMessage("Couldn't load more. Try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  const finish = useCallback(
    (media: PickedMedia) => {
      if (closed.current) return;
      onPick(media);
      onClose();
    },
    [onPick, onClose],
  );

  async function pick(item: LibraryItem) {
    if (busy) return;
    setPickingKey(item.key);
    setMessage("");
    try {
      finish(await pickItem(item));
    } catch {
      if (!closed.current) setMessage(PICK_ERROR);
    } finally {
      if (!closed.current) setPickingKey(null);
    }
  }

  async function uploadFile(file: File) {
    if (busy) return;
    const problem = imageFileError(file);
    if (problem) {
      setMessage(problem);
      return;
    }
    setUploading(true);
    setMessage("");
    try {
      const uploadId = await uploadImage(file);
      // The preview is a browser-local link for the file just sent, so it shows at once.
      finish({ uploadId, url: URL.createObjectURL(file), mimeType: file.type, name: file.name, source: "upload" });
    } catch (error) {
      if (!closed.current) setMessage(messageForError(error));
    } finally {
      if (!closed.current) setUploading(false);
    }
  }

  const empty = emptyText[tab.id];
  const show = visibleParts(tab.id, status, items.length);

  return (
    <div className={styles.body}>
      <div className={styles.tabs} role="tablist" aria-label="Where to choose from">
        {tabs.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={candidate.id === tab.id}
            onClick={() => candidate.id !== tab.id && change(() => setTabId(candidate.id))}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className={styles.filters}>
        <div className={styles.ranges}>
          {(["recent", "all"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={styles.range}
              aria-pressed={range === value}
              onClick={() => value !== range && change(() => setRange(value), true)}
            >
              {value === "recent" ? "Recent" : "All"}
            </button>
          ))}
        </div>
        <OptionMenu
          label="Sort by"
          icon={<ArrowDownUp size={14} aria-hidden="true" />}
          value={order}
          options={[
            { value: "desc", label: "Newest first" },
            { value: "asc", label: "Oldest first" },
          ]}
          onChange={(value) => value !== order && change(() => setOrder(value), true)}
        />
      </div>

      <div className={styles.scroll} role="tabpanel" aria-label={tab.label} aria-busy={show.loading || refreshing}>
        {message && (
          <p className={styles.message} role="alert">
            {message}
          </p>
        )}
        {show.grid && (
          <MediaGrid
            items={items}
            pickingKey={pickingKey}
            uploading={uploading}
            disabled={busy}
            onUploadFile={show.uploadTile ? (file) => void uploadFile(file) : undefined}
            onPick={(item) => void pick(item)}
          />
        )}
        {show.error && (
          <div className={styles.status} role="alert">
            <span>Couldn&apos;t load your media.</span>
            <Button variant="outline" size="sm" onClick={() => change(() => setAttempt((count) => count + 1))}>
              Retry
            </Button>
          </div>
        )}
        {show.loading && (
          <div className={styles.skeletons} aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className={styles.skeletonTile} />
            ))}
          </div>
        )}
        {show.empty &&
          (empty?.promo ? (
            <div className={styles.promo}>
              <h3>{empty.promo.title}</h3>
              <div className={styles.promoImages} aria-hidden="true">
                <Image src={empty.promo.images[0]} alt="" sizes="260px" />
                <Image src={empty.promo.images[1]} alt="" sizes="260px" />
              </div>
              <Link href={empty.promo.href} className={styles.promoCta} onClick={onClose}>
                {empty.promo.cta}
              </Link>
            </div>
          ) : (
            <p className={styles.status}>
              <span>{empty?.text ?? "Nothing here yet."}</span>
            </p>
          ))}
        {nextCursor && (
          <div className={styles.more}>
            <Button variant="outline" size="sm" disabled={loadingMore} onClick={() => void loadMore()}>
              {loadingMore ? "Loading…" : "Load more"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
