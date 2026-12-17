import type { PublicModel } from "@/lib/api/types";
import type { VideoModel } from "@/types/video-generator";
import { toVideoModel } from "./models";

const image = {
  type: "image" as const,
  description: "Start image",
  required: false,
  maxItems: 1,
  supportedContentTypes: ["image/png"],
};
const prompt = { type: "string" as const, description: "Prompt", required: true, maxLength: 2500 };
const choice = (values: string[], fallback: string) => ({
  type: "string" as const,
  description: "Choice",
  enum: values,
  default: fallback,
});

/** Video models shaped as `GET /v1/models` returns them, for tests. */
export const seedanceSource: PublicModel = {
  key: "seedance25_generate",
  plugin: "seedance25",
  operation: "generate",
  name: "Seedance 2.5",
  kind: "video",
  category: ["text-to-video", "image-to-video"],
  description: "Seedance",
  credits: { min: 56, max: 900 },
  // The price depends on the reference videos' seconds, so the studio sends them with the estimate.
  billingEstimate: ["referenceVideoSeconds"],
  input: {
    prompt,
    image,
    end_image: image,
    reference_images: { ...image, maxItems: 4 },
    resolution: choice(["720p", "480p"], "720p"),
    duration: choice(
      Array.from({ length: 27 }, (_, index) => String(index + 4)),
      "5",
    ),
    aspect_ratio: choice(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"], "16:9"),
    audio: { type: "boolean", description: "Sound", default: false },
  },
};

export const hailuoSource: PublicModel = {
  ...seedanceSource,
  key: "hailuo23_generate",
  plugin: "hailuo23",
  name: "MiniMax Hailuo 2.3",
  input: { prompt, image, resolution: choice(["1080p"], "1080p"), duration: choice(["5"], "5") },
};

export const kling21Source: PublicModel = {
  ...seedanceSource,
  key: "kling21_generate",
  plugin: "kling21",
  name: "Kling 2.1 Master",
  input: { prompt, image, duration: choice(["5", "10"], "5"), aspect_ratio: choice(["9:16", "16:9", "1:1"], "16:9") },
};

export const klingO3RefSource: PublicModel = {
  ...seedanceSource,
  key: "klingO3Ref_generate",
  plugin: "klingO3Ref",
  name: "Kling O3 Reference",
  input: {
    prompt,
    reference_images: { ...image, required: true, maxItems: 4 },
    duration: choice(["3", "5", "10"], "5"),
    aspect_ratio: choice(["16:9", "9:16", "1:1"], "16:9"),
  },
};

export const kling3MCSource: PublicModel = {
  ...seedanceSource,
  key: "kling3MC_generate",
  plugin: "kling3MC",
  name: "Kling 3.0 Motion Control",
  input: {
    prompt: { type: "string", description: "Prompt", maxLength: 2500 },
    image: { ...image, required: true },
    video: { ...image, type: "video", required: true, supportedContentTypes: ["video/mp4", "video/quicktime"] },
    audio: { type: "boolean", description: "Keep the clip's sound", default: false },
  },
};

const MB = 1024 * 1024;
const clipField = (maxItems: number, limits: Record<string, number>) => ({
  type: "video" as const,
  description: `Clips to keep a person or motion from: up to ${maxItems}, MP4 or MOV. Refer to them as @Video1…`,
  required: false,
  maxItems,
  supportedContentTypes: ["video/mp4", "video/quicktime"],
  limits,
});
const audioField = (maxItems: number, limits: Record<string, number>) => ({
  type: "audio" as const,
  description: `Sound to use in the video: up to ${maxItems}, MP3 or WAV. Refer to them as @Audio1…`,
  required: false,
  maxItems,
  supportedContentTypes: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave"],
  limits,
});

/** Seedance 2.0 as the API returns it: images, reference videos and audio. */
export const seedanceAVSource: PublicModel = {
  ...seedanceSource,
  key: "seedance2_generate",
  plugin: "seedance2",
  name: "Seedance 2.0",
  input: {
    ...seedanceSource.input,
    prompt: { ...prompt, maxLength: 5000 },
    reference_images: { ...image, maxItems: 9 },
    reference_videos: clipField(3, {
      maxFileBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    }),
    reference_audio: audioField(3, {
      maxFileBytes: 15 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    }),
  },
};

/** Wan 2.6: reference videos but no reference images, and one optional sound. */
export const wanVideosSource: PublicModel = {
  ...seedanceSource,
  key: "wan26_generate",
  plugin: "wan26",
  name: "Wan 2.6",
  input: {
    prompt,
    image,
    reference_videos: clipField(3, { maxFileBytes: 30 * MB, minSeconds: 2, maxSeconds: 30, maxTotalSeconds: 30 }),
    reference_audio: audioField(1, { maxFileBytes: 15 * MB }),
    duration: choice(["5", "10", "15"], "5"),
  },
};

/** Wan 2.5: no reference mode, one optional sound beside the text and frame inputs. */
export const wanAudioSource: PublicModel = {
  ...seedanceSource,
  key: "wan25_generate",
  plugin: "wan25",
  name: "Wan 2.5",
  input: {
    prompt,
    image,
    reference_audio: audioField(1, { maxFileBytes: 15 * MB }),
    duration: choice(["5", "10"], "5"),
  },
};

/** Kling 4: references and videos (its field is `reference_videos`, so it is not Motion Control). */
export const kling4Source: PublicModel = {
  ...seedanceSource,
  key: "kling4_generate",
  plugin: "kling4",
  name: "Kling 4",
  input: {
    prompt,
    image,
    reference_images: { ...image, maxItems: 10 },
    reference_videos: clipField(5, { maxFileBytes: 100 * MB, maxSeconds: 30, maxTotalSeconds: 30 }),
    duration: choice(["5", "10"], "5"),
  },
};

export const seedance: VideoModel = toVideoModel(seedanceSource, {
  maker: "ByteDance",
  symbol: "❋",
  tag: "Top",
  speed: 6,
});
export const hailuo: VideoModel = toVideoModel(hailuoSource, { maker: "MiniMax", symbol: "◎" });
export const kling21: VideoModel = toVideoModel(kling21Source, { maker: "Kuaishou", symbol: "◆", speed: 9 });
export const klingO3Ref: VideoModel = toVideoModel(klingO3RefSource);
export const kling3MC: VideoModel = toVideoModel(kling3MCSource);
export const seedanceAV: VideoModel = toVideoModel(seedanceAVSource);
export const wanVideos: VideoModel = toVideoModel(wanVideosSource);
export const wanAudio: VideoModel = toVideoModel(wanAudioSource);
export const kling4: VideoModel = toVideoModel(kling4Source);
export const testModels: readonly VideoModel[] = [seedance, hailuo, kling21, klingO3Ref, kling3MC];
