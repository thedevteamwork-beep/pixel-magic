"use client";

import { useState } from "react";
import type { AdCard as AdCardData } from "@/lib/marketing/ads";
import { Button } from "@/ui/Button";
import { AdCard } from "./AdCard";
import { AdDetails } from "./AdDetails";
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
  const details = cards.find((card) => card.projectId === detailsId) ?? null;

  return (
    <section className={styles.view} aria-label="My ads">
      <header className={styles.head}>
        <h2>My ads</h2>
        {cards.length > 0 && <span>{cards.length}</span>}
      </header>

      {error && (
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
              onReuse={onReuse}
              onDelete={onDelete}
              onRetry={onRetry}
              onDownload={onDownload}
              onDetails={(c) => setDetailsId(c.projectId)}
            />
          ))}
        </div>
      )}

      {hasMore && cards.length > 0 && (
        <div className={styles.more}>
          <Button variant="outline" onClick={onLoadMore} disabled={loading}>
            {loading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}

      <AdDetails card={details} onClose={() => setDetailsId(null)} />
    </section>
  );
}
