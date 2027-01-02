import type { Metadata } from "next";
import { ButtonWithLink } from "@/ui/Button";

export const metadata: Metadata = { title: "Page not found" };

const studios = [
  { label: "Image", href: "/image" },
  { label: "Video", href: "/video" },
  { label: "Upscale", href: "/upscale" },
  { label: "Influencer", href: "/influencer" },
  { label: "Marketing", href: "/marketing" },
];

/** Shown for any URL that doesn't exist. Next.js adds `noindex`, so it never shows up in search. */
export default function NotFound() {
  return (
    <main
      id="main-content"
      className="page-container mx-auto flex w-full max-w-2xl flex-col items-start px-6 py-24"
      tabIndex={-1}
    >
      <p className="mb-3 text-sm text-muted">404</p>
      <h1 className="mb-4 text-4xl font-semibold tracking-tight">This page doesn’t exist</h1>
      <p className="mb-8 text-base text-muted">
        The link may be old or mistyped. Start from the home page or open a studio.
      </p>
      <ButtonWithLink href="/" size="lg">
        Go to the home page
      </ButtonWithLink>
      <nav aria-label="Studios" className="mt-8 flex flex-wrap gap-2">
        {studios.map((studio) => (
          <ButtonWithLink key={studio.href} href={studio.href} variant="outline" size="sm">
            {studio.label}
          </ButtonWithLink>
        ))}
      </nav>
    </main>
  );
}
