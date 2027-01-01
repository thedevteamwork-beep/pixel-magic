import type { Metadata } from "next";
import { Suspense } from "react";
import { MarketingSkeleton } from "@/components/marketing/MarketingSkeleton";
import { MarketingWorkspace } from "@/components/marketing/MarketingWorkspace";
import { isSampleMode } from "@/lib/marketing/samples";

export const metadata: Metadata = {
  title: "AI Product Video Ad Maker",
  alternates: { canonical: "/marketing" },
  description: "Turn any product into a short video ad: pick a template, add your product, and generate.",
};

export default function MarketingPage({ searchParams }: PageProps<"/marketing">) {
  return (
    <Suspense fallback={<MarketingSkeleton />}>
      <MarketingWorkspaceFromQuery searchParams={searchParams} />
    </Suspense>
  );
}

// Reading the query is request-time data, so it sits inside <Suspense>.
async function MarketingWorkspaceFromQuery({ searchParams }: Pick<PageProps<"/marketing">, "searchParams">) {
  const { sample } = await searchParams;
  const params = new URLSearchParams();
  if (typeof sample === "string") params.set("sample", sample);
  return <MarketingWorkspace sample={isSampleMode(params)} />;
}
