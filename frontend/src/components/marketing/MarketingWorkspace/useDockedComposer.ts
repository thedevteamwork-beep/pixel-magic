import { useEffect, useRef, useState } from "react";

/**
 * Docks the hero's composer at the bottom of the screen once it has scrolled up out of view, and puts it back when its
 * place comes into view again. `anchor` is its place in the hero; while docked it keeps the composer's height, so the
 * page doesn't jump.
 */
export function useDockedComposer(enabled: boolean) {
  const anchor = useRef<HTMLDivElement>(null);
  const [dock, setDock] = useState({ docked: false, height: 0 });

  useEffect(() => {
    const node = anchor.current;
    if (!enabled || !node) return;
    // The sticky site header covers the top of the viewport.
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const docked = !entry.isIntersecting && entry.boundingClientRect.top < header;
        setDock((current) =>
          current.docked === docked ? current : { docked, height: entry.boundingClientRect.height },
        );
      },
      { rootMargin: `${-header}px 0px 0px 0px` },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return { anchor, docked: enabled && dock.docked, height: dock.height };
}
