import type { CSSProperties } from "react";
import loader from "@/assets/styles/generation-loader.module.css";
import { cn } from "@/lib/cn";

/** Each square's place in the diagonal wave: row + column of a 3×3 grid. */
const WAVE = [0, 1, 2, 1, 2, 3, 2, 3, 4];

/**
 * The loader shown where an image or video is being made: a dark tile with a lime pixel mark that lights up in a wave.
 * Fills its parent. Decorative; the caller says what is being made. With reduced motion it stays still.
 */
export function GenerationLoader({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn(loader.loader, className)}>
      <div className={loader.pixels}>
        {WAVE.map((wave, index) => (
          <span key={index} style={{ "--wave": wave } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}
