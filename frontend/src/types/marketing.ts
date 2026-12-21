export type GalleryCategory = "UGC" | "TikTok" | "Commercial";

export type AdFormat = {
  title: string;
  category: string;
  description: string;
  prompt: string;
  previewUrl: string;
  imageUrl?: string;
  tone?: string;
  type?: string;
};

// Used for both hooks and settings.
export type PromptPreset = {
  title: string;
  category: string;
  tag?: string;
  description: string;
  prompt: string;
  previewUrl?: string;
  imageUrl?: string;
  slug: string;
  mineId?: string;
};

export type GalleryTemplate = {
  type: string;
  category: GalleryCategory;
  templateName: string;
  title: string;
  description: string;
  videoName: string;
  prompt: string;
  slug: string;
  templateKey: string;
  productReference: string | null;
  imageReference: string | null;
};

export type PresetAvatar = {
  id: string;
  name: string;
  url: string;
  description?: string;
};

export type AdAsset = { url: string; name: string; description?: string; uploadId?: string };

export type TokenAssignment = {
  token: string;
  kind: "product" | "avatar" | "reference";
  url: string;
  name: string;
  description?: string;
};

export type BriefInput = {
  galleryTemplate?: GalleryTemplate;
  format?: AdFormat;
  hook?: PromptPreset;
  setting?: PromptPreset;
  product?: AdAsset;
  avatar?: AdAsset;
  references: readonly AdAsset[];
  userPrompt: string;
};

export type MarketingProjectType =
  "marketing-product" | "marketing-avatar" | "marketing-hook" | "marketing-setting" | "marketing-ad";

export type AdProduct = AdAsset & { projectId: string; uploadId: string; sourceUrl?: string };

export type AdAvatar = AdAsset & {
  uploadId: string;
  source: "upload" | "influencer" | "preset" | "template";
  projectId?: string;
};

export type AdSettings = {
  modelKey: string;
  duration: string;
  aspectRatio: string;
  resolution?: string;
  audio?: boolean;
};

// The data of a `marketing-ad` project; mirrors backend/src/projects/types/marketing.ts.
export type MarketingAdData = {
  templateKey?: string;
  format?: string;
  hook?: { title: string; prompt: string };
  setting?: { title: string; prompt: string };
  productProjectId: string;
  productUploadId: string;
  avatar?: { name: string; uploadId: string; source: "upload" | "influencer" | "preset" | "template" };
  referenceUploadIds: string[];
  userPrompt: string;
  /** The job writing the ad's prompt; kept so an ad left half-made can pick it up again. */
  promptJobId?: string;
  model: string;
  duration?: string;
  aspectRatio?: string;
  resolution?: string;
  audio?: boolean;
};

export type SavedAd = { projectId: string; title: string; data: MarketingAdData; createdAt: string };
