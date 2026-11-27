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
