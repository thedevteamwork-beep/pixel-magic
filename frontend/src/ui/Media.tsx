import Image, { type ImageProps } from "next/image";
import type { CSSProperties } from "react";
import { MEDIA_BASE_URL } from "@/constants/media";
import { cn } from "@/lib/cn";
import { LazyVideo } from "@/ui/LazyVideo";

export type MediaAsset =
  { kind: "image"; src: string; alt: string } | { kind: "video"; src: string; alt: string; poster?: string };

/** Extra `next/image` options that Media passes straight through (`unoptimized`, `preload`, `style`, `className` …). */
export type MediaImageProps = Omit<ImageProps, "src" | "alt" | "fill" | "sizes">;

type MediaProps = {
  media: MediaAsset;
  /** Fill the nearest positioned parent instead of sizing from `className`/`style`. */
  fill?: boolean;
  /** `next/image` sizes hint. */
  sizes?: string;
  /** Load the image straight away instead of lazily; use only for media visible on first paint. */
  eager?: boolean;
  /** Skip the dark placeholder background, for media layered over something that must show through. */
  plain?: boolean;
  /** Classes and style for the box around the media: position, z-index, transforms, transitions. */
  className?: string;
  style?: CSSProperties;
  /** Options for the image itself: `object-position`, filters, `unoptimized`, `preload`. Ignored for video. */
  imageProps?: MediaImageProps;
  /** A video lets go of its player when far off screen (see `LazyVideo`); for long grids of videos. */
  unloadWhenFar?: boolean;
  /** A video without a poster shows a still frame of itself (see `LazyVideo`). */
  stillFrame?: boolean;
};

/**
 * An image or video that covers its box. The box has a surface background,
 * so a missing or slow asset shows as a dark card rather than a hole.
 */
export function Media({
  media,
  fill,
  sizes = "100vw",
  eager,
  plain,
  className,
  style,
  imageProps,
  unloadWhenFar,
  stillFrame,
}: MediaProps) {
  return (
    <div
      className={cn(fill ? "absolute inset-0" : "relative", "overflow-hidden", !plain && "bg-surface", className)}
      style={style}
    >
      {media.kind === "image" ? (
        <Image
          src={media.src}
          alt={media.alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : undefined}
          // Our /media path is forwarded to storage by a rewrite, which the image optimizer can't follow.
          unoptimized={media.src.startsWith(`${MEDIA_BASE_URL}/`)}
          {...imageProps}
          className={cn("object-cover", imageProps?.className)}
        />
      ) : (
        <LazyVideo
          src={media.src}
          poster={media.poster}
          label={media.alt}
          unloadWhenFar={unloadWhenFar}
          stillFrame={stillFrame}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </div>
  );
}
