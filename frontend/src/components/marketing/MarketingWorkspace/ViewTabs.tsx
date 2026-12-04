import { useRef, type KeyboardEvent } from "react";
import type { MarketingView } from "../MarketingContext";
import styles from "./main.module.css";

type ViewTabsProps = { view: MarketingView; adCount: number; onChange: (view: MarketingView) => void };

const VIEWS: { id: MarketingView; label: string }[] = [
  { id: "templates", label: "Templates" },
  { id: "ads", label: "My ads" },
];

/** Templates · My ads, in the Image studio's tab style. Arrow keys move between them. */
export function ViewTabs({ view, adCount, onChange }: ViewTabsProps) {
  const list = useRef<HTMLDivElement>(null);

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = VIEWS.findIndex((item) => item.id === view);
    const next = VIEWS[(index + step + VIEWS.length) % VIEWS.length];
    onChange(next.id);
    list.current?.querySelector<HTMLButtonElement>(`#marketing-tab-${next.id}`)?.focus();
  }

  return (
    <div ref={list} className={styles.tabs} role="tablist" aria-label="Marketing views" onKeyDown={onKey}>
      {VIEWS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`marketing-tab-${id}`}
          aria-selected={view === id}
          aria-controls="marketing-panel"
          tabIndex={view === id ? 0 : -1}
          onClick={() => onChange(id)}
        >
          {label}
          {id === "ads" && <span>{adCount}</span>}
        </button>
      ))}
    </div>
  );
}
