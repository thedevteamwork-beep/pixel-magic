"use client";

import { cssAspectRatio } from "@/helpers/studio";
import { GenerationLoader } from "@/ui/GenerationLoader";
import { Media } from "@/ui/Media";
import { Composer } from "../Composer";
import { MarketingProvider, useMarketing, type MarketingAd, type MarketingView } from "../MarketingContext";
import { MarketingSkeleton } from "../MarketingSkeleton";
import { TemplatesView } from "../TemplatesView";
import styles from "./main.module.css";

const NOT_STARTED = "This ad didn't start. Try again.";

export function MarketingWorkspace({ sample }: { sample: boolean }) {
  return (
    <MarketingProvider sample={sample}>
      <Studio />
    </MarketingProvider>
  );
}

function Studio() {
  const { state, dispatch, retryModels } = useMarketing();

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

  const tabs: { id: MarketingView; label: string; count?: number }[] = [
    { id: "templates", label: "Templates" },
    { id: "ads", label: "My ads", count: state.ads.length },
  ];

  return (
    <main id="main-content" className={styles.workspace} tabIndex={-1}>
      <section className={styles.canvas} aria-label="Marketing Studio">
        <header className={styles.header}>
          <div>
            <h1>Marketing Studio</h1>
            <p>Turn any product into a video ad</p>
          </div>
          <div className={styles.tabs} role="tablist" aria-label="Marketing views">
            {tabs.map(({ id, label, count }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`marketing-tab-${id}`}
                aria-selected={state.view === id}
                aria-controls="marketing-panel"
                onClick={() => dispatch({ type: "view", view: id })}
              >
                {label}
                {count !== undefined ? <span>{count}</span> : null}
              </button>
            ))}
          </div>
        </header>
        <div
          id="marketing-panel"
          role="tabpanel"
          aria-labelledby={`marketing-tab-${state.view}`}
          className={styles.panel}
        >
          {state.view === "templates" && <TemplatesView />}
          {state.view === "ads" &&
            (state.ads.length > 0 ? (
              <AdList ads={state.ads} />
            ) : (
              <p className={styles.empty}>Your ads will appear here.</p>
            ))}
        </div>
      </section>
      <Composer />
    </main>
  );
}

// A first, plain list of the ads made in this visit. My ads (its own view) replaces it.
function AdList({ ads }: { ads: MarketingAd[] }) {
  return (
    <ul className={styles.ads}>
      {ads.map((ad) => {
        const { job } = ad;
        const url = job?.status === "completed" ? job.outputs[0]?.url : undefined;
        const failed = !job || job.status === "failed";
        return (
          <li key={ad.projectId} className={styles.ad}>
            <div className={styles.adFrame} style={{ aspectRatio: cssAspectRatio(ad.data.aspectRatio ?? "9:16") }}>
              {url ? (
                <Media media={{ kind: "video", src: url, alt: ad.title }} fill />
              ) : failed ? (
                <p className={styles.adFailed}>{job?.error?.message ?? NOT_STARTED}</p>
              ) : (
                <>
                  <GenerationLoader />
                  <p className={styles.adStatus} role="status">
                    Creating your ad…
                  </p>
                </>
              )}
            </div>
            <p className={styles.adTitle}>{ad.title}</p>
          </li>
        );
      })}
    </ul>
  );
}
