import type { ReactNode } from "react";

export function PolicyPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main id="main-content" className="page-container mx-auto w-full max-w-4xl px-6 py-16" tabIndex={-1}>
      <div id="top" aria-hidden="true" />
      <p className="mb-3 text-sm text-muted">Pixel Magic · Last updated {updated}</p>
      <h1 className="mb-8 text-4xl font-semibold tracking-tight">{title}</h1>
      <div className="space-y-8 text-base leading-7 text-foreground [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        {children}
      </div>
    </main>
  );
}
