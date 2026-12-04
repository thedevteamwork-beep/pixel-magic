"use client";

import { AdsView } from "../AdsView";
import { Composer } from "../Composer";
import { Hero } from "../Hero";
import { MarketingProvider, useMarketing } from "../MarketingContext";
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
  const myAds = useMyAds(state, dispatch, removeLater, generate);
  const { view } = state;
  const { anchor, docked, height } = useDockedComposer(state.modelsStatus === "ready" && view === "templates");

  if (state.modelsStatus === "loading") return <MarketingSkeleton />;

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
        {view === "ads" && (
          <h2 className={styles.adsTitle}>
            My ads <span>{myAds.count}</span>
          </h2>
        )}
        <ViewTabs view={view} adCount={myAds.count} onChange={(next) => dispatch({ type: "view", view: next })} />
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
            onBrowseTemplates={() => dispatch({ type: "view", view: "templates" })}
          />
        )}
      </div>
      {view === "ads" && <Composer docked />}
    </main>
  );
}
