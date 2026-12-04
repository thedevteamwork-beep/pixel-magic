import type { AdSettings } from "@/types/marketing";

type SummaryInput = {
  modelName?: string;
  settings: AdSettings;
  hook?: string;
  setting?: string;
  /** Reference photos besides the product and avatar. */
  photos: number;
};

/** What else an ad is made with, in one line: "Seedance 2.5 · 9:16 · 8s · Hook: Interview · 2 photos". */
export function settingsSummary({ modelName, settings, hook, setting, photos }: SummaryInput): string {
  return [
    modelName,
    settings.aspectRatio,
    settings.duration && `${settings.duration}s`,
    hook && `Hook: ${hook}`,
    setting && `Setting: ${setting}`,
    photos > 0 && `${photos} ${photos === 1 ? "photo" : "photos"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
