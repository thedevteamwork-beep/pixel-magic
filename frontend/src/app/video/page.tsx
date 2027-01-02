import type { Metadata } from "next";
import { Suspense } from "react";
import { VideoSkeleton } from "@/components/video-generator/VideoSkeleton";
import { VideoWorkspace } from "@/components/video-generator/VideoWorkspace";
import { discoveryTemplates } from "@/components/landing/constants";
import { landingAssets } from "@/constants/landing-media";
import { DEFAULT_VIDEO_MODEL, videoInspirations } from "@/components/video-generator/constants";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "AI Video Generator",
  path: "/video",
  description:
    "Turn a text prompt or a still image into an AI video with models like Kling, Veo and Seedance. Choose the camera move and compare takes.",
});

type VideoSearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function VideoPage({ searchParams }: { searchParams: VideoSearchParams }) {
  return (
    <Suspense fallback={<VideoSkeleton />}>
      <WorkspaceFromQuery searchParams={searchParams} />
    </Suspense>
  );
}

async function WorkspaceFromQuery({ searchParams }: { searchParams: VideoSearchParams }) {
  const { model, preset, sample, template } = await searchParams;
  // Models come from the API at runtime: an unknown `?model=` falls back to the default there.
  const selectedModel = typeof model === "string" ? model : DEFAULT_VIDEO_MODEL;
  const selectedPreset = videoInspirations.find((item) => item.id === preset)?.id ?? null;
  const selectedTemplate =
    typeof template === "string"
      ? discoveryTemplates.find((item) => item.id === template && item.mediaType === "video")
      : undefined;
  const initialPrompt = selectedTemplate?.prompt;
  const initialReferenceUrls = selectedTemplate?.referenceAssets?.map((reference) => landingAssets[reference].image);
  // `?sample=1` (development only) shows sample videos and only pretends to render.
  const sampleMode = process.env.NODE_ENV !== "production" && sample === "1";
  return (
    <VideoWorkspace
      key={`${selectedModel}:${selectedPreset ?? ""}:${template ?? ""}:${sampleMode}`}
      initialModel={selectedModel}
      initialPreset={selectedPreset}
      initialPrompt={initialPrompt}
      initialReferenceUrls={initialReferenceUrls}
      sample={sampleMode}
    />
  );
}
