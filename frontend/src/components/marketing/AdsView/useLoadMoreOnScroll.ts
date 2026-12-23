import { useEffect, useRef } from "react";

// Starts the next page while the user is still some way above the end, so it is usually there when they arrive.
const LOOK_AHEAD = "600px 0px";

/**
 * Loads the next page when the returned marker, placed after the last item, comes near the screen. It watches only
 * while `enabled` (more pages, nothing loading, no error), so a failed load waits for the user's Retry instead of
 * trying again in a loop. When a load ends `enabled` turns on again and the marker is checked afresh, so a page too
 * short to fill the screen goes on to the next one.
 */
export function useLoadMoreOnScroll(enabled: boolean, onLoadMore: () => void) {
  const marker = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = marker.current;
    if (!enabled || !node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        onLoadMore();
      },
      { rootMargin: LOOK_AHEAD },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, onLoadMore]);

  return marker;
}
