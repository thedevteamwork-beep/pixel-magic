import { describe, expect, it } from "vitest";
import { getOperation } from "../../src/models/registry.js";

const MB = 1024 * 1024;
const BYTEDANCE = {
  minWidth: 300,
  minHeight: 300,
  maxWidth: 6000,
  maxHeight: 6000,
};

const rows: [string, string, Record<string, number>][] = [
  [
    "veo31",
    "reference_images",
    { minWidth: 300, minHeight: 300, maxTotalBytes: 20 * MB },
  ],
  [
    "veo31Fast",
    "reference_images",
    { minWidth: 300, minHeight: 300, maxTotalBytes: 20 * MB },
  ],
  ["seedance2", "reference_images", BYTEDANCE],
  ["seedance2Fast", "reference_images", BYTEDANCE],
  ["seedance25", "reference_images", { ...BYTEDANCE, maxTotalBytes: 30 * MB }],
  [
    "seedance25Flash",
    "reference_images",
    { ...BYTEDANCE, maxTotalBytes: 64 * MB },
  ],
  ["nanoBanana", "images", { maxTotalBytes: 40 * MB }],
  ["nanoBanana2", "images", { maxTotalBytes: 40 * MB }],
  ["nanoBanana21", "images", { maxTotalBytes: 40 * MB }],
  ["nanoBananaPro", "images", { maxTotalBytes: 40 * MB }],
  [
    "kling4",
    "video",
    { maxSeconds: 30, maxTotalSeconds: 30, maxTotalBytes: 200 * MB },
  ],
  ["kling4", "reference_images", { maxTotalBytes: 60 * MB }],
  ["hailuo3", "reference_images", { maxTotalBytes: 60 * MB }],
];

describe("upload limit numbers", () => {
  it.each(rows)("%s %s", (plugin, field, limits) => {
    const input = getOperation(plugin, "generate")!.schema.input as Record<
      string,
      { limits?: unknown }
    >;
    expect(input[field]!.limits).toEqual(limits);
  });
});
