"use client";

import { MarketingProvider, useMarketing, type MarketingView } from "../MarketingContext";
import { MarketingSkeleton } from "../MarketingSkeleton";
import { TemplatesView } from "../TemplatesView";
import styles from "./main.module.css";

const AD_COUNT = 0;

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
    { id: "ads", label: "My ads", count: AD_COUNT },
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
          {state.view === "ads" && <p className={styles.empty}>Your ads will appear here.</p>}
        </div>
      </section>
      {/* The composer bar goes here. */}
      <div className={styles.composer} aria-hidden="true" />
    </main>
  );
}
