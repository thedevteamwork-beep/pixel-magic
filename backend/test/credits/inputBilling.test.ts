import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { flux2ProGenerate as flux2Pro } from "../../src/models/plugins/flux2Pro/generate/index.js";
import { gpt2Generate as gpt2 } from "../../src/models/plugins/gpt2/generate/index.js";
import { kling4Generate as kling4 } from "../../src/models/plugins/kling4/generate/index.js";
import { krea2Generate as krea2 } from "../../src/models/plugins/krea2/generate/index.js";
import { seedance25Generate as seedance25 } from "../../src/models/plugins/seedance25/generate/index.js";
import { seedance25FlashGenerate as seedance25Flash } from "../../src/models/plugins/seedance25Flash/generate/index.js";
import { seedance2Generate as seedance2 } from "../../src/models/plugins/seedance2/generate/index.js";
import { seedance2FastGenerate as seedance2Fast } from "../../src/models/plugins/seedance2Fast/generate/index.js";
import { seedream55Generate as seedream55 } from "../../src/models/plugins/seedream55/generate/index.js";
import type { ModelDefinition } from "../../src/models/types.js";
import { estimateCredits } from "../../src/services/credits/estimate.js";

const deps = { creditMapping: DEFAULT_TIERED_CREDIT_MAPPING };
const ids = (n: number) => Array.from({ length: n }, () => randomUUID());

/** Credits per job under the built-in mapping. */
function credits(
  model: ModelDefinition,
  input: Record<string, unknown>,
  measures: Parameters<typeof estimateCredits>[3] = {},
): number {
  return estimateCredits(deps, model, { prompt: "a city", ...input }, measures)
    .creditsPerJob;
}

// credits = rate x (output seconds + reference video seconds), the rate being the with-video one.
describe("Seedance with a reference video bills its seconds", () => {
  const video = { reference_videos: ids(1) };
  const tenSeconds = { referenceVideoSeconds: 10 };

  it.each([
    ["seedance2 720p", seedance2, "720p", 3, 5],
    ["seedance2 480p", seedance2, "480p", 2, 3],
    ["seedance2 1080p", seedance2, "1080p", 7, 11],
    ["seedance2 4k", seedance2, "4k", 14, 23],
    ["seedance2Fast 720p", seedance2Fast, "720p", 3, 4],
    ["seedance2Fast 480p", seedance2Fast, "480p", 1, 2],
    ["seedance25 720p", seedance25, "720p", 5, 7],
    ["seedance25 480p", seedance25, "480p", 2, 4],
    ["seedance25Flash 720p", seedance25Flash, "720p", 3, 5],
    ["seedance25Flash 480p", seedance25Flash, "480p", 2, 2],
  ] as const)("%s", (_name, model, resolution, withVideo, without) => {
    const options = { resolution, duration: "5" };
    // No video: the plain rate on the output seconds.
    expect(credits(model, options)).toBe(without * 5);
    // A 10 s reference video and a 5 s output: rate x (5 + 10).
    expect(credits(model, { ...options, ...video }, tenSeconds)).toBe(
      withVideo * (5 + 10),
    );
  });

  it("charges what the job measured, not what the estimate said", () => {
    const options = { resolution: "720p", duration: "5", ...video };
    expect(credits(seedance2, options, { referenceVideoSeconds: 1 })).toBe(
      3 * (5 + 1),
    );
    expect(credits(seedance2, options, { referenceVideoSeconds: 12 })).toBe(
      3 * (5 + 12),
    );
  });

  it("reference audio alone changes nothing", () => {
    const options = { resolution: "720p", duration: "5" };
    expect(
      credits(seedance25Flash, { ...options, reference_audio: ids(1) }),
    ).toBe(credits(seedance25Flash, options));
  });
});

describe("Kling 4 with a reference video", () => {
  it.each([
    ["720p", 3, 5],
    ["1080p", 5, 7],
  ] as const)(
    "%s: output seconds only, at the lower rate",
    (resolution, withVideo, without) => {
      const options = { resolution, duration: "5" };
      expect(credits(kling4, options)).toBe(without * 5);
      // fal bills output seconds only: the video's length is not metered.
      expect(
        credits(kling4, { ...options, reference_videos: ids(1) }, {
          referenceVideoSeconds: 20,
        } as never),
      ).toBe(withVideo * 5);
    },
  );
});

describe("Seedream 5.5 adds 1 credit per input image", () => {
  it.each([
    ["2K", 2],
    ["1.5K", 1],
    ["1K", 1],
  ] as const)("%s", (output_resolution, base) => {
    const at = (n: number) =>
      credits(seedream55, { output_resolution, images: ids(n) });
    expect(at(0)).toBe(base);
    expect(at(1)).toBe(base + 1);
    expect(at(3)).toBe(base + 3);
  });
});

describe("GPT Image 2 adds 1.5 credits per reference image", () => {
  it("2K Low: 1 base", () => {
    const at = (n: number) =>
      credits(gpt2, {
        output_resolution: "2K",
        quality: "low",
        images: ids(n),
      });
    expect(at(0)).toBe(1);
    // 1 + 2 x 1.5 = 4
    expect(at(2)).toBe(4);
  });

  it("4K Medium has no separate over-charge: 3 base, then 1.5 each", () => {
    const at = (n: number) =>
      credits(gpt2, {
        output_resolution: "4K",
        quality: "medium",
        images: ids(n),
      });
    expect(at(0)).toBe(3);
    // 3 + 2 x 1.5 = 6
    expect(at(2)).toBe(6);
  });
});

describe("Krea 2 prices a reference, not how many", () => {
  it.each([
    ["medium", 1, 2],
    ["large", 2, 2],
  ] as const)("%s", (model, without, withReference) => {
    expect(credits(krea2, { model })).toBe(without);
    expect(credits(krea2, { model, images: ids(1) })).toBe(withReference);
    expect(credits(krea2, { model, images: ids(4) })).toBe(withReference);
  });
});

describe("Flux 2 Pro: edit tier and 0.45 credits per input megapixel", () => {
  it("text-to-image: 1 credit at 1K, 3 at 2K", () => {
    expect(credits(flux2Pro, { output_resolution: "1K" })).toBe(1);
    expect(credits(flux2Pro, { output_resolution: "2K" })).toBe(3);
  });

  it("a 1 MP input lands on the sheet's edit price", () => {
    const edit = { images: ids(1) };
    // 0.89 + 0.45 = 1.34, rounded up once
    expect(
      credits(
        flux2Pro,
        { output_resolution: "1K", ...edit },
        {
          inputMegapixels: 1,
        },
      ),
    ).toBe(2);
    // 2.21 + 0.45 = 2.66
    expect(
      credits(
        flux2Pro,
        { output_resolution: "2K", ...edit },
        {
          inputMegapixels: 1,
        },
      ),
    ).toBe(3);
  });

  it("a large input costs more", () => {
    const edit = { images: ids(1) };
    // 0.89 + 12 x 0.45 = 6.29 -> 7
    expect(
      credits(
        flux2Pro,
        { output_resolution: "1K", ...edit },
        {
          inputMegapixels: 12,
        },
      ),
    ).toBe(7);
    // 2.21 + 12 x 0.45 = 7.61 -> 8
    expect(
      credits(
        flux2Pro,
        { output_resolution: "2K", ...edit },
        {
          inputMegapixels: 12,
        },
      ),
    ).toBe(8);
  });
});
