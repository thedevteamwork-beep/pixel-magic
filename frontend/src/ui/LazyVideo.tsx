"use client";

import { useEffect, useRef, useState } from "react";

type LazyVideoProps = {
  src: string;
  poster?: string;
  label: string;
  className?: string;
  /**
   * Lets go of the video once it is far off screen (about 1.5 screens away) and loads it again on the way back. For
   * long grids of videos: phones allow only so many media players at once.
   */
  unloadWhenFar?: boolean;
  /** Without a poster, shows a still frame of the video itself while it isn't playing (loads its metadata). */
  stillFrame?: boolean;
  /** Plays without sound (the default). A page that lets the user turn sound on passes `false` for that one video. */
  muted?: boolean;
};

/** How far off screen a video may be before `unloadWhenFar` lets go of it. */
const FAR_MARGIN = "150% 0px";

/**
 * Looping video (muted unless `muted={false}`) that only downloads once it's near the viewport,
 * and pauses while off-screen. Doesn't autoplay for reduced-motion users.
 * With `stillFrame` and no poster, a frame of the video itself shows while it isn't playing.
 */
export function LazyVideo({
  src,
  poster,
  label,
  className,
  unloadWhenFar = false,
  stillFrame = false,
  muted = true,
}: LazyVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setLoaded(true);
      },
      { rootMargin: "200px" },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video || !unloadWhenFar) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) setLoaded(false);
      },
      { rootMargin: FAR_MARGIN },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [unloadWhenFar]);

  // Without its source, `load()` frees the player the video was holding.
  useEffect(() => {
    const video = ref.current;
    if (video && unloadWhenFar && !loaded && video.currentSrc) video.load();
  }, [loaded, unloadWhenFar]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !loaded) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (inView && !reducedMotion) {
      video.play().catch(() => {
        // Autoplay can be refused (e.g. low-power mode); the poster stays visible.
      });
    } else {
      video.pause();
    }
  }, [inView, loaded]);

  // A start time makes browsers paint that frame once the video's metadata is in.
  const source = poster || !stillFrame ? src : `${src}#t=0.1`;

  return (
    <video
      ref={ref}
      src={loaded ? source : undefined}
      poster={poster}
      muted={muted}
      loop
      playsInline
      preload={loaded && stillFrame ? "metadata" : "none"}
      aria-label={label}
      className={className}
    />
  );
}
