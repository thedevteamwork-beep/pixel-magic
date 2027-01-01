"use client";

import { Media } from "@/ui/Media";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Check,
  CheckCheck,
  CircleHelp,
  Heart,
  ImagePlus,
  LayoutGrid,
  List,
  LoaderCircle,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { imageInspirations, imageTemplateArtwork, REMOTE_IMAGE } from "./constants";
import { downloadResult } from "@/lib/image-generator/download";
import { landingAssets } from "@/constants/landing-media";
import type {
  ImageResult,
  ImageRun,
  InspirationItem,
  NextStep,
  NextStepOption,
  StudioModel,
} from "@/types/image-generator";
import { Modal } from "@/ui/Modal";
import { ImageFeed } from "./ImageFeed";
import { ImageViewer } from "./ImageViewer";
import { ImageWelcome } from "./ImageWelcome";
import { cssAspectRatio } from "@/helpers/studio";
import type { TemplateItem } from "@/types/landing";
import { GenerationLoader } from "@/ui/GenerationLoader";
import styles from "./main.module.css";

export type ImageResultsProps = {
  items: readonly ImageResult[];
  /** Every generation of this visit that still matters, newest first. */
  runs?: readonly ImageRun[];
  onRetryRun?: (id: string) => void;
  onDismissRun?: (id: string) => void;
  generationKey?: number;
  variant?: "library" | "canvas";
  modelName?: string;
  workspaceView?: "canvas" | "history";
  onViewChange?: (view: "canvas" | "history") => void;
  onOpenCreative?: () => void;
  onHelp?: () => void;
  creativeOpen?: boolean;
  creativeCount?: number;
  /** The studio's models, for naming a result's model. */
  models?: readonly StudioModel[];
  onReuse: (item: ImageResult) => void;
  /** Generates a result's prompt and settings again. */
  onRerun?: (item: ImageResult) => void;
  /** What a result can become next, offered beside it on the canvas. */
  nextSteps?: readonly NextStepOption[];
  onNextStep?: (item: ImageResult, step: NextStep) => void;
  /** Absent when the selected model takes no reference images. */
  onReference?: (item: ImageResult) => void;
  onFavorite: (id: string) => void;
  onDelete: (ids: readonly string[]) => void;
  onSelectInspiration: (id: string) => void;
  /** A GPT Image 2 template from the welcome screen. */
  onSelectTemplate: (template: TemplateItem) => void;
};

type LibraryTab = "all" | "favorites";
type Layout = "grid" | "list";

function imageRatio(value: string) {
  return /^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/.test(value) ? value.replace(":", " / ") : "1 / 1";
}

/** Keeps the link (open in a new tab works) but saves the file under a readable name on click. */
function download(item: ImageResult) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    void downloadResult(item);
  };
}

function matchesQuery(text: string, query: string) {
  return !query || text.toLocaleLowerCase().includes(query);
}

function InspirationCard({ item, onSelect }: { item: InspirationItem; onSelect: (id: string) => void }) {
  const asset = imageTemplateArtwork[item.id] ?? landingAssets[item.asset];
  return (
    <button
      type="button"
      className={styles.inspirationCard}
      style={{ aspectRatio: imageRatio(item.aspectRatio) }}
      onClick={() => onSelect(item.id)}
      aria-label={`Use ${item.title} inspiration`}
    >
      <Media
        media={{ kind: "image", src: asset.image, alt: asset.alt }}
        fill
        sizes="(max-width: 600px) 90vw, (max-width: 1100px) 40vw, 26vw"
        className={styles.coverImage}
      />
      <span className={styles.inspirationShade} aria-hidden="true" />
      <span className={styles.inspirationCategory}>{item.category}</span>
      <span className={styles.inspirationCopy}>
        <span>{item.title}</span>
        <small>
          Use this look <ArrowUpRight size={12} aria-hidden="true" />
        </small>
      </span>
      <span className={styles.inspirationArrow} aria-hidden="true">
        <ArrowUpRight size={17} />
      </span>
    </button>
  );
}

function ResultCard({
  item,
  selecting,
  selected,
  onSelect,
  onPreview,
  onFavorite,
  onReuse,
}: {
  item: ImageResult;
  selecting: boolean;
  selected: boolean;
  onSelect: () => void;
  onPreview: () => void;
  onFavorite: () => void;
  onReuse: () => void;
}) {
  return (
    <article className={`${styles.resultCard} ${selected ? styles.selectedCard : ""}`}>
      <div className={styles.resultVisual} style={{ aspectRatio: imageRatio(item.aspectRatio) }}>
        <button
          type="button"
          className={styles.openPreview}
          onClick={selecting ? onSelect : onPreview}
          aria-label={
            selecting ? `${selected ? "Deselect" : "Select"} image: ${item.alt}` : `Preview image: ${item.alt}`
          }
          aria-haspopup={selecting ? undefined : "dialog"}
        >
          <Media
            media={{ kind: "image", src: item.url, alt: item.alt }}
            fill
            sizes="(max-width: 600px) 90vw, (max-width: 1100px) 40vw, 26vw"
            className={styles.coverImage}
            imageProps={REMOTE_IMAGE}
          />
        </button>
        {selecting && (
          <label className={styles.imageResultsSelectControl}>
            <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select image: ${item.alt}`} />
            <span aria-hidden="true">{selected && <Check size={14} />}</span>
          </label>
        )}
        <button
          type="button"
          className={`${styles.favorite} ${item.favorite ? styles.isFavorite : ""}`}
          onClick={onFavorite}
          aria-pressed={item.favorite}
          aria-label={`${item.favorite ? "Remove image from" : "Add image to"} favorites`}
        >
          <Heart size={16} fill={item.favorite ? "currentColor" : "none"} aria-hidden="true" />
        </button>
        {!selecting && (
          <div className={styles.quickActions}>
            <button type="button" onClick={onReuse}>
              <Undo2 size={14} aria-hidden="true" /> Reuse prompt
            </button>
            <a href={item.url} onClick={download(item)} aria-label="Download image">
              <ArrowDownToLine size={15} aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
      <div className={styles.resultCopy}>
        <button
          type="button"
          className={styles.promptButton}
          onClick={onPreview}
          aria-label={`View image details: ${item.prompt}`}
        >
          {item.prompt}
        </button>
        <p>
          <span>{item.modelName}</span>
          <span aria-hidden="true">·</span>
          <span>{item.sizeLabel}</span>
        </p>
      </div>
    </article>
  );
}

export function ImageResults({
  items,
  runs = [],
  onRetryRun,
  onDismissRun,
  generationKey = 0,
  variant = "library",
  modelName: selectedModelName,
  workspaceView,
  onViewChange,
  onOpenCreative,
  onHelp,
  creativeOpen = false,
  creativeCount = 0,
  models,
  onReuse,
  onRerun,
  nextSteps = [],
  onNextStep = () => undefined,
  onReference,
  onFavorite,
  onDelete,
  onSelectInspiration,
  onSelectTemplate,
}: ImageResultsProps) {
  const [localView, setLocalView] = useState<"canvas" | "history">("canvas");
  /** The image open large, and the list its arrows step through (the canvas's, or History's as filtered). */
  const [viewer, setViewer] = useState<{ id: string; from: "canvas" | "history" } | null>(null);
  const [tab, setTab] = useState<LibraryTab>("all");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<Layout>("grid");
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [inspirationOpen, setInspirationOpen] = useState(false);
  const tabId = useId();
  const panelId = useId();
  const searchId = useId();
  const allTabRef = useRef<HTMLButtonElement>(null);
  const favoritesTabRef = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const previousGenerationKey = useRef(generationKey);
  const searchQuery = query.trim().toLocaleLowerCase();
  const favorites = items.filter((item) => item.favorite).length;
  const running = runs.filter((run) => run.status === "running");
  const pending = running.length > 0;
  // Finished runs are shown by their images; these still need a card of their own.
  const openRuns = runs.filter((run) => run.status !== "done");
  const selected = items.filter((item) => selectedIds.has(item.id));
  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (tab === "all" || item.favorite) &&
          matchesQuery(`${item.prompt} ${item.modelName} ${item.sizeLabel} ${item.aspectRatio}`, searchQuery),
      ),
    [items, tab, searchQuery],
  );
  const inspirations = imageInspirations.filter((item) =>
    matchesQuery(`${item.title} ${item.category} ${item.prompt}`, searchQuery),
  );
  const showInspiration = items.length === 0 && !pending && tab === "all";
  const currentView = workspaceView ?? localView;
  const showCreativeCanvas = variant === "canvas" && currentView === "canvas";
  const emptyCanvasHistory = variant === "canvas" && currentView === "history" && items.length === 0 && !pending;
  const showLibraryControls = !showCreativeCanvas && !emptyCanvasHistory;
  const allVisibleSelected = filtered.length > 0 && filtered.every((item) => selectedIds.has(item.id));

  // A request started elsewhere in the workspace should reveal its new results.
  // Keep the user's preferred grid/list layout when clearing library filters.
  useEffect(() => {
    if (generationKey === previousGenerationKey.current) return;
    previousGenerationKey.current = generationKey;
    if (generationKey <= 0) return;
    // Resetting the library view is a response to a new request from outside this component, so it has to happen in an effect.
    /* eslint-disable react-hooks/set-state-in-effect */
    setTab("all");
    setQuery("");
    setSelecting(false);
    setSelectedIds(new Set());
    setViewer(null);
    setDownloadsOpen(false);
    setInspirationOpen(false);
    setLocalView("canvas");
    onViewChange?.("canvas");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [generationKey, onViewChange]);

  function focusTab(nextTab: LibraryTab) {
    setTab(nextTab);
    (nextTab === "all" ? allTabRef : favoritesTabRef).current?.focus();
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    focusTab(event.key === "Home" ? "all" : event.key === "End" ? "favorites" : tab === "all" ? "favorites" : "all");
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleVisible() {
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const item of filtered) {
        if (allVisibleSelected) next.delete(item.id);
        else next.add(item.id);
      }
      return next;
    });
  }

  function deleteItems(ids: readonly string[]) {
    if (!ids.length) return;
    setDownloadsOpen(false);
    setSelectedIds(new Set());
    setSelecting(false);
    onDelete(ids);
    requestAnimationFrame(() => resultsRef.current?.focus());
  }

  function resetFilters() {
    setQuery("");
    setTab("all");
  }

  function selectInspiration(id: string) {
    setInspirationOpen(false);
    changeWorkspaceView("canvas");
    onSelectInspiration(id);
  }

  function changeWorkspaceView(view: "canvas" | "history") {
    setLocalView(view);
    onViewChange?.(view);
  }

  return (
    <section
      className={`${styles.imageResultsResults} ${variant === "canvas" ? styles.creativeWorkspace : ""}`}
      aria-label="Image results and inspiration"
      ref={resultsRef}
      tabIndex={-1}
    >
      {variant === "canvas" && (
        <div className={styles.workspaceToolbar}>
          <div className={styles.workspaceActions}>
            <div className={styles.workspaceViews} role="group" aria-label="Workspace view">
              <button
                type="button"
                aria-pressed={currentView === "canvas"}
                onClick={() => changeWorkspaceView("canvas")}
              >
                Create
              </button>
              <button
                type="button"
                aria-pressed={currentView === "history"}
                onClick={() => changeWorkspaceView("history")}
              >
                History{items.length > 0 && <span>{items.length}</span>}
              </button>
            </div>
            {onOpenCreative && (
              <button
                type="button"
                className={`${styles.creativeToggle} ${creativeOpen ? styles.creativeToggleOpen : ""}`}
                onClick={onOpenCreative}
                aria-label="Creative options"
                aria-expanded={creativeOpen}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span className={styles.creativeLabel}>Creative options</span>
                {creativeCount > 0 && <span className={styles.creativeCount}>{creativeCount}</span>}
              </button>
            )}
            {onHelp && (
              <button
                type="button"
                className={styles.helpButton}
                onClick={onHelp}
                aria-label="How the image studio works"
                title="How the image studio works"
              >
                <CircleHelp size={17} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
      {showLibraryControls && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.tabs} role="tablist" aria-label="Image library">
              <button
                type="button"
                role="tab"
                id={`${tabId}-all`}
                ref={allTabRef}
                aria-selected={tab === "all"}
                aria-controls={panelId}
                tabIndex={tab === "all" ? 0 : -1}
                onKeyDown={handleTabKey}
                onClick={() => setTab("all")}
              >
                My creations <span>{items.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id={`${tabId}-favorites`}
                ref={favoritesTabRef}
                aria-selected={tab === "favorites"}
                aria-controls={panelId}
                tabIndex={tab === "favorites" ? 0 : -1}
                onKeyDown={handleTabKey}
                onClick={() => setTab("favorites")}
              >
                <Heart size={13} aria-hidden="true" /> Favorites <span>{favorites}</span>
              </button>
            </div>
          </div>

          <div className={styles.imageResultsControls}>
            <div className={styles.imageResultsSearch}>
              <Search size={15} aria-hidden="true" />
              <label className={styles.imageResultsSrOnly} htmlFor={searchId}>
                {items.length ? "Search your creations" : "Search inspiration"}
              </label>
              <input
                id={searchId}
                type="search"
                placeholder={items.length ? "Search your creations…" : "Find a little inspiration…"}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search">
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className={styles.viewControls}>
              {items.length > 0 && (
                <button
                  type="button"
                  className={`${styles.selectButton} ${selecting ? styles.activeControl : ""}`}
                  aria-pressed={selecting}
                  onClick={() => {
                    setSelecting((current) => !current);
                    setSelectedIds(new Set());
                  }}
                >
                  <CheckCheck size={15} aria-hidden="true" />
                  {selecting ? "Cancel" : "Select"}
                </button>
              )}
              <div className={styles.layoutToggle} role="group" aria-label="Results layout">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={layout === "grid"}
                  onClick={() => setLayout("grid")}
                >
                  <LayoutGrid size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={layout === "list"}
                  onClick={() => setLayout("list")}
                >
                  <List size={17} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {showLibraryControls && selecting && (
        <div className={styles.selectionBar}>
          <button type="button" className={styles.selectAll} onClick={toggleVisible} disabled={!filtered.length}>
            <span aria-hidden="true">{allVisibleSelected && <Check size={11} />}</span>
            {allVisibleSelected ? "Deselect visible" : "Select visible"}
          </button>
          <span className={styles.selectedCount} role="status">
            {selected.length} selected
          </span>
          <div className={styles.selectionActions}>
            <button type="button" onClick={() => setDownloadsOpen(true)} disabled={!selected.length}>
              <ArrowDownToLine size={14} aria-hidden="true" /> Downloads
            </button>
            <button
              type="button"
              className={styles.deleteAction}
              onClick={() => deleteItems(selected.map((item) => item.id))}
              disabled={!selected.length}
            >
              <Trash2 size={14} aria-hidden="true" /> Remove
            </button>
          </div>
        </div>
      )}

      <div
        className={styles.library}
        role={showLibraryControls ? "tabpanel" : undefined}
        id={panelId}
        aria-labelledby={showLibraryControls ? `${tabId}-${tab}` : undefined}
        aria-busy={pending && (showCreativeCanvas || tab === "all")}
      >
        {showCreativeCanvas ? (
          <div className={styles.creativeCanvas}>
            {items.length > 0 || openRuns.length > 0 ? (
              <ImageFeed
                items={items}
                runs={openRuns}
                nextSteps={nextSteps}
                onOpen={(id) => setViewer({ id, from: "canvas" })}
                onFavorite={onFavorite}
                onReuse={onReuse}
                onRerun={onRerun}
                onNextStep={onNextStep}
                onRetryRun={onRetryRun}
                onDismissRun={onDismissRun}
              />
            ) : (
              <ImageWelcome
                modelName={selectedModelName}
                onSelectTemplate={onSelectTemplate}
                onExplore={() => setInspirationOpen(true)}
              />
            )}
          </div>
        ) : emptyCanvasHistory ? (
          <div className={styles.emptyHistory}>
            <ImagePlus size={30} strokeWidth={1.3} aria-hidden="true" />
            <h2>No images yet</h2>
            <p>Create your first image to start your collection.</p>
            <button type="button" onClick={() => changeWorkspaceView("canvas")}>
              Create an image <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>
        ) : showInspiration ? (
          <>
            <div className={styles.inspirationHeading}>
              <p>
                <Sparkles size={13} aria-hidden="true" /> A LITTLE INSPIRATION
              </p>
              <h2>
                Your next idea, <em>in view.</em>
              </h2>
              <span>Start with a look you love. Add a little of you.</span>
            </div>
            {inspirations.length ? (
              <div className={`${styles.inspirationGrid} ${layout === "list" ? styles.inspirationList : ""}`}>
                {inspirations.map((item) => (
                  <InspirationCard key={item.id} item={item} onSelect={selectInspiration} />
                ))}
              </div>
            ) : (
              <EmptyResults query={query} onReset={resetFilters} />
            )}
            <p className={styles.inspirationNote}>Curated looks. Choose one to load its prompt and shape.</p>
          </>
        ) : (
          <>
            {(pending || filtered.length > 0) && (
              <div className={`${styles.resultGrid} ${layout === "list" ? styles.resultList : ""}`}>
                {tab === "all" &&
                  running.flatMap((run) =>
                    Array.from({ length: Math.min(4, Math.max(1, run.count)) }, (_, index) => (
                      <div className={styles.pendingCard} key={`${run.id}-${index}`} role="status">
                        <div className={styles.pendingFrame} style={{ aspectRatio: cssAspectRatio(run.ratio) }}>
                          <GenerationLoader />
                        </div>
                        <span>
                          <LoaderCircle size={13} className={styles.imageResultsSpinner} aria-hidden="true" />
                          Creating {run.count > 1 ? `image ${index + 1}` : "image"}
                        </span>
                        <small title={run.prompt}>
                          {run.modelName} · {run.prompt}
                        </small>
                      </div>
                    )),
                  )}
                {filtered.map((item) => (
                  <ResultCard
                    key={item.id}
                    item={item}
                    selecting={selecting}
                    selected={selectedIds.has(item.id)}
                    onSelect={() => toggleSelected(item.id)}
                    onPreview={() => setViewer({ id: item.id, from: "history" })}
                    onFavorite={() => onFavorite(item.id)}
                    onReuse={() => onReuse(item)}
                  />
                ))}
              </div>
            )}
            {(!pending || tab === "favorites") && !filtered.length && (
              <EmptyResults query={query} favorites={tab === "favorites"} onReset={resetFilters} />
            )}
            {filtered.length > 0 && (
              <p className={styles.resultsNote}>
                {filtered.length} {filtered.length === 1 ? "image" : "images"}
                {tab === "favorites" ? " in favorites" : " in this view"} <span aria-hidden="true">·</span> Preview an
                image to see its prompt and settings.
              </p>
            )}
          </>
        )}
      </div>

      <Modal
        open={inspirationOpen}
        onClose={() => setInspirationOpen(false)}
        title="Find a little inspiration"
        className={styles.inspirationModal}
      >
        <div className={styles.inspirationModalContent}>
          <p>Pick a look to load its prompt and settings. Add a little of you.</p>
          <div className={styles.inspirationGrid}>
            {imageInspirations.map((item) => (
              <InspirationCard key={item.id} item={item} onSelect={selectInspiration} />
            ))}
          </div>
        </div>
      </Modal>

      <ImageViewer
        items={viewer?.from === "history" ? filtered : items}
        activeId={viewer?.id ?? null}
        models={models}
        nextSteps={nextSteps}
        onNavigate={(id) => setViewer((current) => current && { ...current, id })}
        onClose={() => setViewer(null)}
        onFavorite={onFavorite}
        onRerun={onRerun}
        onReuse={onReuse}
        onNextStep={onNextStep}
        onReference={onReference}
        onDelete={(id) => onDelete([id])}
      />

      <Modal
        open={downloadsOpen && selected.length > 0}
        onClose={() => setDownloadsOpen(false)}
        title="Download selected images"
        className={styles.downloadModal}
      >
        <div className={styles.downloadContents}>
          <p>Download each image in its original format.</p>
          <ul>
            {selected.map((item) => (
              <li key={item.id}>
                <span className={styles.downloadThumb}>
                  <Media
                    media={{ kind: "image", src: item.url, alt: "" }}
                    fill
                    sizes="48px"
                    imageProps={REMOTE_IMAGE}
                  />
                </span>
                <div>
                  <strong>{item.modelName}</strong>
                  <span>{item.prompt}</span>
                </div>
                <a href={item.url} onClick={download(item)} aria-label={`Download image: ${item.alt}`}>
                  <ArrowDownToLine size={16} aria-hidden="true" />
                  <span>Download</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </section>
  );
}

function EmptyResults({
  query,
  favorites = false,
  onReset,
}: {
  query: string;
  favorites?: boolean;
  onReset: () => void;
}) {
  return (
    <div className={styles.imageResultsEmpty}>
      <span className={styles.emptyIcon}>
        {query ? (
          <SearchX size={25} aria-hidden="true" />
        ) : favorites ? (
          <Heart size={25} aria-hidden="true" />
        ) : (
          <SlidersHorizontal size={25} aria-hidden="true" />
        )}
      </span>
      <h2>{query ? "A different search?" : favorites ? "Keep the looks you love." : "Your next idea starts here."}</h2>
      <p>
        {query
          ? "No images match this search. Try a model, a subject, or a different word."
          : favorites
            ? "Tap the heart on an image to find it here whenever inspiration calls."
            : "Explore the inspiration collection to find a starting point."}
      </p>
      <button type="button" onClick={onReset}>
        {query ? "Clear search and filters" : "Browse my creations"}
        <ArrowUpRight size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
