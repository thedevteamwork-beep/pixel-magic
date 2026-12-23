"use client";

import { useState } from "react";
import type { AdCard as AdCardData } from "@/lib/marketing/ads";
import { Button } from "@/ui/Button";
import { AdCard } from "./AdCard";
import { AdDetails } from "./AdDetails";
import { useLoadMoreOnScroll } from "./useLoadMoreOnScroll";
import styles from "./main.module.css";

type AdsViewProps = {
  cards: AdCardData[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  onLoadMore: () => void;
  onRetryLoad: () => void;
  onReuse: (card: AdCardData) => void;
  onDelete: (card: AdCardData) => void;
  onRetry: (card: AdCardData) => void;
  onDownload: (card: AdCardData) => void;
  onBrowseTemplates: () => void;
};

/** The user's ads as a grid of tiles in their own shapes, with an empty state that points to templates. */
export function AdsView({
  cards,
  loading,
  error,
  hasMore,
  onLoadMore,
  onRetryLoad,
  onReuse,
  onDelete,
  onRetry,
  onDownload,
  onBrowseTemplates,
}: AdsViewProps) {
  const [detailsId, setDetailsId] = useState<string | null>(null);
  // One ad plays with sound at a time: turning one on turns the last one off.
  const [soundId, setSoundId] = useState<string | null>(null);
  const details = cards.find((card) => card.projectId === detailsId) ?? null;
  // The next page loads as the user nears the end; a failed load waits for its Try again.
  const marker = useLoadMoreOnScroll(hasMore && cards.length > 0 && !loading && !error, onLoadMore);

  return (
    <section className={styles.view} aria-label="My ads">
      <header className={styles.head}>
        <h2>My ads</h2>
        {cards.length > 0 && <span>{cards.length}</span>}
      </header>

      {error && cards.length === 0 && (
        <div className={styles.notice} role="alert">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={onRetryLoad}>
            Try again
          </Button>
        </div>
      )}

      {cards.length === 0 && !error && (
        <div className={styles.empty}>
          {loading ? (
            <p role="status">Loading your ads…</p>
          ) : (
            <>
              <h3>Nothing here yet</h3>
              <p>Your ads appear here.</p>
              <Button onClick={onBrowseTemplates}>Browse templates</Button>
            </>
          )}
        </div>
      )}

      {cards.length > 0 && (
        <div className={styles.grid}>
          {cards.map((card) => (
            <AdCard
              key={card.projectId}
              card={card}
              soundOn={soundId === card.projectId}
              onToggleSound={(c) => setSoundId((now) => (now === c.projectId ? null : c.projectId))}
              onReuse={onReuse}
              onDelete={onDelete}
              onRetry={onRetry}
              onDownload={onDownload}
              onDetails={(c) => setDetailsId(c.projectId)}
            />
          ))}
        </div>
      )}

      {cards.length > 0 && (
        <div ref={marker} className={styles.more}>
          {loading && <p role="status">Loading more ads…</p>}
          {error && (
            <div className={styles.notice} role="alert">
              <p>{error}</p>
              <Button size="sm" variant="outline" onClick={onRetryLoad}>
                Try again
              </Button>
            </div>
          )}
        </div>
      )}

      <AdDetails card={details} onClose={() => setDetailsId(null)} />
    </section>
  );
}
