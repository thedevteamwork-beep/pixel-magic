import { useSyncExternalStore } from "react";

/** The explore grid's columns by screen width; two below the last one. */
const BREAKPOINTS = [
  { query: "(min-width: 1000px)", columns: 4 },
  { query: "(min-width: 600px)", columns: 3 },
] as const;
const PHONE_COLUMNS = 2;

function subscribe(onChange: () => void): () => void {
  const lists = BREAKPOINTS.map(({ query }) => window.matchMedia(query));
  for (const list of lists) list.addEventListener("change", onChange);
  return () => {
    for (const list of lists) list.removeEventListener("change", onChange);
  };
}

function columnsNow(): number {
  return BREAKPOINTS.find(({ query }) => window.matchMedia(query).matches)?.columns ?? PHONE_COLUMNS;
}

/** How many masonry columns fit the screen; follows the window as it resizes. */
export function useColumns(): number {
  return useSyncExternalStore(subscribe, columnsNow, () => BREAKPOINTS[0].columns);
}
