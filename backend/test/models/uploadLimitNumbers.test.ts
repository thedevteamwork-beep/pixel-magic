import { describe, expect, it } from "vitest";
import { getOperation, listModels } from "../../src/models/registry.js";

const MB = 1024 * 1024;
const IMAGE_CAP = 30 * MB;
const CLIP_CAP = 100 * MB;
const AUDIO_CAP = 15 * MB;
const TOTAL_CAP = 100 * MB;

const BYTEDANCE = {
  minWidth: 300,
  minHeight: 300,
  maxWidth: 6000,
  maxHeight: 6000,
};

function pixels(min: number, max: number) {
  return { minWidth: min, minHeight: min, maxWidth: max, maxHeight: max };
}

// Numbers a provider documents, written out so a change to one is a visible diff.
const rows: [string, string, Record<string, number>][] = [
  // Gemini Omni Flash: Pixelbin documents 25 MB for the reference images in total (Google: up to 6 images);
  // Google's Vertex AI page: up to 10 images (20 MB each inline) and 3 videos of 15 seconds per prompt; Pixelbin: 25 MB of images in total.
  [
    "geminiOmniFlash",
    "reference_images",
    { maxFileBytes: 20 * MB, maxTotalBytes: 25 * MB },
  ],
  [
    "geminiOmniFlash",
    "reference_videos",
    { maxFileBytes: 20 * MB, maxTotalBytes: 60 * MB, maxSeconds: 15 },
  ],
  // Seedance: 30 MB per image, 300 to 6000 px, a 64 MB request body for every model.
  [
    "seedance2",
    "reference_images",
    { maxFileBytes: 30 * MB, maxTotalBytes: 64 * MB, ...BYTEDANCE },
  ],
  [
    "seedance2Fast",
    "reference_images",
    { maxFileBytes: 30 * MB, maxTotalBytes: 64 * MB, ...BYTEDANCE },
  ],
  [
    "seedance25",
    "reference_images",
    { maxFileBytes: 30 * MB, maxTotalBytes: 64 * MB, ...BYTEDANCE },
  ],
  [
    "seedance25Flash",
    "reference_images",
    { maxFileBytes: 30 * MB, maxTotalBytes: 64 * MB, ...BYTEDANCE },
  ],
  // Seedance 2.6: Pixelbin documents 25 MB for each image and 30 MB for the references together.
  [
    "seedance26",
    "reference_images",
    { maxFileBytes: 25 * MB, maxTotalBytes: 30 * MB, ...BYTEDANCE },
  ],
  ["seedance26", "image", { maxFileBytes: 25 * MB, ...BYTEDANCE }],
  ["seedance26", "end_image", { maxFileBytes: 25 * MB, ...BYTEDANCE }],
  ["seedance2", "image", { maxFileBytes: 30 * MB, ...BYTEDANCE }],
  ["seedance25", "end_image", { maxFileBytes: 30 * MB, ...BYTEDANCE }],
  ["seedancePro", "end_image", { maxFileBytes: 30 * MB, ...BYTEDANCE }],
  // Veo: Google documents no per-reference number; 3 x 20 MB.
  [
    "veo31",
    "reference_images",
    {
      maxFileBytes: 20 * MB,
      maxTotalBytes: 60 * MB,
      minWidth: 300,
      minHeight: 300,
    },
  ],
  [
    "veo31Fast",
    "reference_images",
    {
      maxFileBytes: 20 * MB,
      maxTotalBytes: 60 * MB,
      minWidth: 300,
      minHeight: 300,
    },
  ],
  // Nano Banana: the owner chose 100 MB in total for all four.
  ["nanoBanana", "images", { maxFileBytes: 7 * MB, maxTotalBytes: 100 * MB }],
  ["nanoBanana2", "images", { maxFileBytes: 20 * MB, maxTotalBytes: 100 * MB }],
  [
    "nanoBanana21",
    "images",
    { maxFileBytes: 20 * MB, maxTotalBytes: 100 * MB },
  ],
  [
    "nanoBananaPro",
    "images",
    { maxFileBytes: 20 * MB, maxTotalBytes: 100 * MB },
  ],
  // Kling.
  [
    "kling4",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxSeconds: 30,
      maxTotalSeconds: 30,
      maxTotalBytes: 100 * MB,
    },
  ],
  ["klingO3Ref", "reference_videos", { maxFileBytes: 100 * MB, maxSeconds: 8 }],
  // Reference videos and audio (Pixelbin): clips 100 MB each (our ceiling, Pixelbin says 200), audio 15 MB each.
  [
    "seedance2",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    },
  ],
  [
    "seedance2Fast",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    },
  ],
  [
    "seedance25",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "seedance25Flash",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "seedance26",
    "reference_videos",
    {
      maxFileBytes: 100 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "seedance2",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 45 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    },
  ],
  [
    "seedance2Fast",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 45 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    },
  ],
  [
    "seedance25",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "seedance25Flash",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 75 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "seedance26",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 100 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  [
    "hailuo3",
    "reference_videos",
    {
      maxFileBytes: 50 * MB,
      maxTotalBytes: 50 * MB,
      minSeconds: 2,
      maxSeconds: 15,
      maxTotalSeconds: 15,
    },
  ],
  [
    "hailuo3",
    "reference_audio",
    {
      maxFileBytes: 15 * MB,
      maxTotalBytes: 45 * MB,
      minSeconds: 2,
      maxSeconds: 15,
    },
  ],
  [
    "wan26",
    "reference_videos",
    {
      maxFileBytes: 30 * MB,
      maxTotalBytes: 50 * MB,
      minSeconds: 2,
      maxSeconds: 30,
      maxTotalSeconds: 30,
    },
  ],
  ["wan25", "reference_audio", { maxFileBytes: 15 * MB }],
  ["wan26", "reference_audio", { maxFileBytes: 15 * MB }],
  ["wan27", "reference_audio", { maxFileBytes: 15 * MB }],
  [
    "kling4",
    "reference_images",
    {
      maxFileBytes: 30 * MB,
      maxTotalBytes: 100 * MB,
      minWidth: 300,
      minHeight: 300,
    },
  ],
  [
    "klingO3Ref",
    "reference_images",
    {
      maxFileBytes: 30 * MB,
      maxTotalBytes: 100 * MB,
      minWidth: 300,
      minHeight: 300,
    },
  ],
  ["kling3", "image", { maxFileBytes: 30 * MB, minWidth: 300, minHeight: 300 }],
  ["kling3MC", "image", { maxFileBytes: 10 * MB, ...pixels(340, 3850) }],
  ["kling3MC", "video", { maxFileBytes: 100 * MB, maxSeconds: 30 }],
  ["kling21", "image", { maxFileBytes: 10 * MB, ...pixels(300, 3850) }],
  [
    "kling25",
    "image",
    { maxFileBytes: 10 * MB, minWidth: 300, minHeight: 300 },
  ],
  ["kling26", "image", { maxFileBytes: 10 * MB, ...pixels(300, 3850) }],
  // Hailuo: 3 takes 30 MB, 256 to 5760 px, a 64 MB request body.
  [
    "hailuo3",
    "reference_images",
    {
      maxFileBytes: 30 * MB,
      maxTotalBytes: 64 * MB,
      ...pixels(256, 5760),
    },
  ],
  [
    "hailuo2",
    "image",
    { maxFileBytes: 20 * MB, minWidth: 300, minHeight: 300 },
  ],
  // Wan.
  ["wan22", "image", { maxFileBytes: 20 * MB }],
  ["wan25", "image", { maxFileBytes: 10 * MB, ...pixels(360, 2000) }],
  ["wan26", "image", { maxFileBytes: 25 * MB, ...pixels(240, 7680) }],
  ["wan27", "image", { maxFileBytes: 20 * MB }],
  // Images.
  [
    "qwen3",
    "images",
    { maxFileBytes: 10 * MB, maxTotalBytes: 30 * MB, ...pixels(384, 2048) },
  ],
  ["recraftV4", "images", { maxFileBytes: 20 * MB, maxTotalBytes: 64 * MB }],
  ["recraftCreative", "image", { maxFileBytes: 20 * MB, ...pixels(256, 4096) }],
  ["recraftCrisp", "image", { maxFileBytes: 20 * MB, ...pixels(32, 4096) }],
  ["topaz", "image", { maxFileBytes: 20 * MB }],
];

describe("upload limit numbers", () => {
  it.each(rows)("%s %s", (plugin, field, limits) => {
    const input =
      getOperation(plugin, "generate")?.schema.input ??
      getOperation(plugin, "upscale")!.schema.input;
    const got = (input as Record<string, { limits?: unknown }>)[field]!.limits;
    expect(got).toEqual(limits);
  });
});

// A new model cannot ship without its limits: every upload field of every
// registered model states its per-file cap, and a multi-file field its total.
describe("every upload field declares its limits", () => {
  const fields = listModels().flatMap((model) =>
    model.uploads.map((rule) => ({ model: model.key, rule })),
  );

  it("finds the upload fields", () => {
    expect(fields.length).toBeGreaterThan(80);
  });

  it.each(fields.map((f) => [`${f.model} ${f.rule.field}`, f.rule] as const))(
    "%s",
    (_name, rule) => {
      const limits = rule.limits;
      // 1. Every upload field has a per-file cap, never above its kind's global cap.
      const globalCap =
        rule.kind === "video"
          ? CLIP_CAP
          : rule.kind === "audio"
            ? AUDIO_CAP
            : IMAGE_CAP;
      expect(limits?.maxFileBytes).toBeGreaterThan(0);
      expect(limits!.maxFileBytes).toBeLessThanOrEqual(globalCap);
      // 2. A field that takes several files has a combined cap; one file has none.
      if (rule.max > 1) {
        expect(limits?.maxTotalBytes).toBeGreaterThanOrEqual(
          limits!.maxFileBytes!,
        );
        expect(limits!.maxTotalBytes).toBeLessThanOrEqual(TOTAL_CAP);
      } else {
        expect(limits?.maxTotalBytes).toBeUndefined();
      }
    },
  );
});

// Where a provider documents no combined cap, the total is
// min(maxItems x maxFileBytes, 100 MB). Fields whose total is documented are
// listed here and left out of the formula.
describe("derived combined caps follow the formula", () => {
  const documentedTotals = new Set([
    "seedance2 reference_images",
    "seedance2Fast reference_images",
    "seedance25 reference_images",
    "seedance25Flash reference_images",
    "seedance26 reference_images",
    "hailuo3 reference_images",
    "hailuo3 reference_videos",
    "wan26 reference_videos",
    "recraftV4 images",
    "geminiOmniFlash reference_images",
  ]);
  const derived = listModels().flatMap((model) =>
    model.uploads
      .filter(
        (rule) =>
          rule.max > 1 &&
          !documentedTotals.has(`${model.plugin} ${rule.field}`),
      )
      .map((rule) => [`${model.key} ${rule.field}`, rule] as const),
  );

  it("finds the derived fields", () => {
    expect(derived.length).toBeGreaterThan(10);
  });

  it.each(derived)("%s", (name, rule) => {
    // Nano Banana's 100 MB is the owner's own pick, not the formula.
    if (name.startsWith("nanoBanana")) {
      expect(rule.limits!.maxTotalBytes).toBe(100 * MB);
      return;
    }
    expect(rule.limits!.maxTotalBytes).toBe(
      Math.min(rule.max * rule.limits!.maxFileBytes!, TOTAL_CAP),
    );
  });
});
