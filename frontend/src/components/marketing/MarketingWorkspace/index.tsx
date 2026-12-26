"use client";

import { useCallback, useRef } from "react";
import { AdsView } from "../AdsView";
import { Composer, type ComposerHandle } from "../Composer";
import { Hero } from "../Hero";
import { MarketingProvider, useMarketing, type MarketingView } from "../MarketingContext";
import { MarketingSkeleton } from "../MarketingSkeleton";
import { TemplatesView } from "../TemplatesView";
import { useMyAds } from "./useMyAds";
import { useDockedComposer } from "./useDockedComposer";
import { ViewTabs } from "./ViewTabs";
import styles from "./main.module.css";

export function MarketingWorkspace({ sample }: { sample: boolean }) {
  return (
    <MarketingProvider sample={sample}>
      <Studio />
    </MarketingProvider>
  );
}

/**
 * Templates: the hero with the composer under its headline, then Explore templates; the composer docks at the bottom
 * once scrolled away. My ads: the ads, with the composer docked at the bottom.
 */
function Studio() {
  const { state, dispatch, retryModels, removeLater, generate } = useMarketing();
  // Reuse input and Retry fill the composer that is docked on this tab; on a phone it opens so the inputs are seen.
  const composer = useRef<ComposerHandle>(null);
  const openInputs = useCallback(() => composer.current?.openInputs(), []);
  const myAds = useMyAds(state, dispatch, removeLater, generate, openInputs);
  // The studio opens on My ads when the user has ads, and on Templates when there is nothing to show yet. Until
  // the first ads have loaded it shows the skeleton, so the page never opens on one view and jumps to the other.
  const view: MarketingView = state.viewChosen ? state.view : myAds.count > 0 ? "ads" : "templates";
  const loadingAds = !state.sample && !state.viewChosen && myAds.loading && myAds.count === 0;
  const chooseView = (next: MarketingView) => dispatch({ type: "view", view: next });
  const { anchor, docked, height } = useDockedComposer(state.modelsStatus === "ready" && view === "templates");

  if (state.modelsStatus === "loading" || loadingAds) return <MarketingSkeleton />;

  if (state.modelsStatus === "error") {
    return (
      <main id="main-content" className={styles.workspace} tabIndex={-1}>
        <div className={styles.error} role="alert">
          <p>{state.modelsError || "The studio could not load. Check your connection and try again."}</p>
          <button type="button" onClick={retryModels}>
            Retry
          </button>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className={styles.workspace} data-view={view} tabIndex={-1}>
      <h1 className={styles.srOnly}>Marketing Studio</h1>
      <div className={styles.topbar}>
        <ViewTabs view={view} adCount={myAds.count} onChange={chooseView} />
      </div>
      <div id="marketing-panel" role="tabpanel" aria-labelledby={`marketing-tab-${view}`} className={styles.panel}>
        {view === "templates" ? (
          <>
            <Hero>
              <div ref={anchor} style={docked ? { height } : undefined}>
                <Composer docked={docked} />
              </div>
            </Hero>
            <TemplatesView />
          </>
        ) : (
          <AdsView
            cards={myAds.cards}
            loading={myAds.loading}
            error={myAds.error}
            hasMore={myAds.hasMore}
            onLoadMore={myAds.loadMore}
            onRetryLoad={myAds.retryLoad}
            onReuse={myAds.reuse}
            onDelete={myAds.remove}
            onRetry={myAds.retry}
            onDownload={myAds.download}
            onBrowseTemplates={() => chooseView("templates")}
          />
        )}
      </div>
      {view === "ads" && <Composer docked ref={composer} />}
    </main>
  );
}
