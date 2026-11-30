import { useEffect, useRef, useState } from "react";
import { shouldDock } from "@/lib/marketing/dock";

/**
 * Docks the hero's composer at the bottom of the screen while its place is out of reach: scrolled up under the header,
 * or cut off below the fold on a short screen. It goes back once its place is fully in view. `anchor` is that place;
 * while docked it keeps the composer's height, so the page doesn't jump.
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
        const docked = shouldDock(entry.boundingClientRect, header, window.innerHeight);
        setDock((current) =>
          current.docked === docked ? current : { docked, height: entry.boundingClientRect.height },
        );
      },
      // Told when the place starts or stops being fully visible, and when it leaves or enters the view.
      { rootMargin: `${-header}px 0px 0px 0px`, threshold: [0, 1] },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return { anchor, docked: enabled && dock.docked, height: dock.height };
}
