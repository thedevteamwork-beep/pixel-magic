import type { Metadata } from "next";
import { Suspense } from "react";
import { InfluencerSkeleton } from "@/components/ai-influencer/InfluencerSkeleton";
import { InfluencerWorkspace } from "@/components/ai-influencer/InfluencerWorkspace";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "AI Influencer Generator",
  path: "/influencer",
  description:
    "Design a consistent AI influencer: choose a look, shape every detail, and save your character for every campaign.",
});

export default function InfluencerPage({ searchParams }: PageProps<"/influencer">) {
  return (
    <Suspense fallback={<InfluencerSkeleton />}>
      <InfluencerWorkspaceFromQuery searchParams={searchParams} />
    </Suspense>
  );
}

// Reading the query is request-time data, so it sits inside <Suspense>.
async function InfluencerWorkspaceFromQuery({ searchParams }: Pick<PageProps<"/influencer">, "searchParams">) {
  const { project } = await searchParams;
  return <InfluencerWorkspace initialProjectId={typeof project === "string" ? project : null} />;
}
