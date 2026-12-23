import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { flux2ProGenerate as flux2Pro } from "../../src/models/plugins/flux2Pro/generate/index.js";
import { gpt2Generate as gpt2 } from "../../src/models/plugins/gpt2/generate/index.js";
import { gpt25FlareGenerate as gpt25Flare } from "../../src/models/plugins/gpt25Flare/generate/index.js";
import { gpt25SunburstGenerate as gpt25Sunburst } from "../../src/models/plugins/gpt25Sunburst/generate/index.js";
import { grokImagine15Generate as grokImagine15 } from "../../src/models/plugins/grokImagine15/generate/index.js";
import { grokImagineImageGenerate as grokImagineImage } from "../../src/models/plugins/grokImagineImage/generate/index.js";
import { recraftV4Generate as recraftV4 } from "../../src/models/plugins/recraftV4/generate/index.js";
import { seedream5ProGenerate as seedream5Pro } from "../../src/models/plugins/seedream5Pro/generate/index.js";
import { kling4Generate as kling4 } from "../../src/models/plugins/kling4/generate/index.js";
import { krea2Generate as krea2 } from "../../src/models/plugins/krea2/generate/index.js";
import { seedance25Generate as seedance25 } from "../../src/models/plugins/seedance25/generate/index.js";
import { seedance25FlashGenerate as seedance25Flash } from "../../src/models/plugins/seedance25Flash/generate/index.js";
import { seedance26Generate as seedance26 } from "../../src/models/plugins/seedance26/generate/index.js";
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

  // BytePlus bills USD per second: 720p $0.1522 with video / $0.2544 without, 1080p $0.3767 / $0.6261, 4k $0.6222 /
  // $1.0110. The mapping turns each into credits (price / $0.034, up under 5 credits, nearest from 5).
  it.each([
    ["seedance26 720p", "720p", 5, 7],
    ["seedance26 1080p", "1080p", 11, 18],
    ["seedance26 4k", "4k", 18, 30],
  ] as const)("%s", (_name, resolution, withVideo, without) => {
    const options = { resolution, duration: "5" };
    expect(credits(seedance26, options)).toBe(without * 5);
    expect(credits(seedance26, { ...options, ...video }, tenSeconds)).toBe(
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

  describe("Seedance 2.6 bills an input video as at least 4 seconds and at most 30", () => {
    const options = { resolution: "720p", duration: "5", ...video };

    it.each([
      // [what the job measured, the seconds billed with the 5 s output]
      [1, 4],
      [3.2, 4],
      [4, 4],
      [4.2, 5],
      [10, 10],
      [30, 30],
      [45, 30],
    ])("a %s s clip bills %s s", (clip, billed) => {
      expect(
        credits(seedance26, options, { referenceVideoSeconds: clip }),
      ).toBe(5 * (5 + billed));
    });

    it("Seedance 2.5 has no floor, so a 1 s clip bills 1 s", () => {
      expect(credits(seedance25, options, { referenceVideoSeconds: 1 })).toBe(
        5 * (5 + 1),
      );
    });

    it("a job with no input video is not charged the floor", () => {
      expect(credits(seedance26, { resolution: "720p", duration: "5" })).toBe(
        7 * 5,
      );
    });
  });

  it("reference audio alone changes nothing", () => {
    const options = { resolution: "720p", duration: "5" };
    expect(
      credits(seedance25Flash, { ...options, reference_audio: ids(1) }),
    ).toBe(credits(seedance25Flash, options));
  });
});

// fal bills the reference video's seconds on top of the output seconds (input + output), at the same per-second rate.
describe("Kling 4 with a reference video bills input + output seconds", () => {
  it.each([
    ["720p", 3, 5],
    ["1080p", 5, 7],
  ] as const)("%s", (resolution, withVideo, without) => {
    const options = { resolution, duration: "5" };
    const video = { ...options, reference_videos: ids(1) };
    // No video: the plain rate on the 5 output seconds.
    expect(credits(kling4, options)).toBe(without * 5);
    // A 10 s clip and a 5 s output: rate x (5 + 10).
    expect(credits(kling4, video, { referenceVideoSeconds: 10 })).toBe(
      withVideo * 15,
    );
    // The measured length is what is charged.
    expect(credits(kling4, video, { referenceVideoSeconds: 20 })).toBe(
      withVideo * 25,
    );
  });

  it("fal bills at least 2x the output seconds, and so do we", () => {
    // A 1 s clip and a 5 s output: fal bills max(1 + 5, 2 x 5) = 10 s, and `duration` is 5 + max(5, 1) = 10.
    const short = {
      resolution: "720p",
      duration: "5",
      reference_videos: ids(1),
    };
    expect(credits(kling4, short, { referenceVideoSeconds: 1 })).toBe(3 * 10);
    // A clip as long as the output sits exactly on the floor.
    expect(credits(kling4, short, { referenceVideoSeconds: 5 })).toBe(3 * 10);
    // Past the floor it is input + output again: 5 + 8 = 13 s.
    expect(credits(kling4, short, { referenceVideoSeconds: 8 })).toBe(3 * 13);
  });
});

// $0.008 per input image = 0.235 credits, charged as 0.25; the sum is rounded up once.
describe("Seedream 5.5 adds 0.25 credits per input image", () => {
  it.each([
    ["2K", 2, 2.5, 4.5],
    ["1.5K", 1, 1.5, 3.5],
    ["1K", 1, 1.5, 3.5],
  ] as const)("%s", (output_resolution, base, one, ten) => {
    const at = (n: number) =>
      credits(seedream55, { output_resolution, images: ids(n) });
    expect(at(0)).toBe(base);
    // base + 0.25, rounded up to the next half credit
    expect(at(1)).toBe(one);
    // base + 10 x 0.25 = base + 2.5, a half already
    expect(at(10)).toBe(ten);
  });

  it("four images are exactly one more credit", () => {
    expect(
      credits(seedream55, { output_resolution: "1K", images: ids(4) }),
    ).toBe(2);
  });
});

// First image free, $0.003 (0.09 credits) from the 2nd on. 1K output $0.045 = 1.32 credits, 2K $0.09 = 2.65.
describe("Seedream 5.0 Pro: the first input image is free", () => {
  it.each([
    ["1K", 2, 1.5, 2.5],
    ["1.5K", 2, 1.5, 2.5],
    ["2K", 3, 3, 3.5],
  ] as const)("%s", (output_resolution, none, two, ten) => {
    const at = (n: number) =>
      credits(seedream5Pro, { output_resolution, images: ids(n) });
    expect(at(0)).toBe(none);
    // 1 image is the plain tier: no charge for it.
    expect(at(1)).toBe(none);
    // 1K: 1.32 + 0.09 = 1.41 -> 1.5; 2K: 2.65 + 0.09 = 2.74 -> 3
    expect(at(2)).toBe(two);
    // 1K: 1.32 + 9 x 0.09 = 2.13 -> 2.5; 2K: 2.65 + 0.81 = 3.46 -> 3.5
    expect(at(10)).toBe(ten);
  });
});

// +$0.01 per reference image (1-7) = 0.30 credits; a start frame and text-to-video add nothing.
describe("Grok Imagine Video 1.5 charges per reference image", () => {
  const options = { resolution: "720p", duration: "5" };

  it("no images: 25 (5 s at 5)", () => {
    expect(credits(grokImagine15, options)).toBe(25);
  });

  it("a start frame is not a reference", () => {
    expect(credits(grokImagine15, { ...options, image: ids(1) })).toBe(25);
  });

  it("1 reference: 25 + 0.30 = 25.30 -> 25.5", () => {
    expect(
      credits(grokImagine15, { ...options, reference_images: ids(1) }),
    ).toBe(25.5);
  });

  it("7 references: 25 + 7 x 0.30 = 27.10 -> 27.5", () => {
    expect(
      credits(grokImagine15, { ...options, reference_images: ids(7) }),
    ).toBe(27.5);
  });
});

// Edit adds $0.01 per input image (0.30 credits). Bases are unrounded: medium 1K $0.06 = 1.76, 2K $0.08 = 2.35.
describe("Grok Imagine Image charges per input image", () => {
  it.each([
    ["1k", 2, 2.5, 3],
    ["2k", 2.5, 3, 3.5],
  ] as const)("%s", (output_resolution, none, one, three) => {
    const at = (n: number) =>
      credits(grokImagineImage, { output_resolution, images: ids(n) });
    expect(at(0)).toBe(none);
    // 1K: 1.76 + 0.30 = 2.06 -> 2.5; 2K: 2.35 + 0.30 = 2.65 -> 3
    expect(at(1)).toBe(one);
    // 1K: 1.76 + 0.90 = 2.66 -> 3; 2K: 2.35 + 0.90 = 3.25 -> 3.5
    expect(at(3)).toBe(three);
  });
});

// +$0.005 on every job because we never send style_id: $0.040 = 1.18 credits, inside the 2-credit base.
describe("Recraft V4", () => {
  it("costs 2 credits whatever the number of style images", () => {
    // The style images are required, so there is no job without one.
    expect(credits(recraftV4, { images: ids(1) })).toBe(2);
    expect(credits(recraftV4, { images: ids(10) })).toBe(2);
  });
});

// fal bills a reference image as image input tokens at $8 per 1M: $0.008 = 0.24 credits (0.35 at 4K, $0.012).
describe("GPT Image 2, 2.5 Flare and 2.5 Sunburst charge 0.24 credits per reference image", () => {
  it.each([
    // [model, resolution, quality, base, credits for 2 references]
    // gpt2 2K Low: 1 + 0.48 = 1.48 -> 1.5
    ["gpt2", gpt2, "2K", "low", 1, 1.5],
    // gpt2 4K Medium: 3 + 2 x 0.35 = 3.70 -> 4
    ["gpt2", gpt2, "4K", "medium", 3, 4],
    // Flare 1K Medium: 4 + 0.48 = 4.48 -> 4.5
    ["gpt25Flare", gpt25Flare, "1K", "medium", 4, 4.5],
    // Flare 4K Medium: 8 + 0.70 = 8.70 -> 9
    ["gpt25Flare", gpt25Flare, "4K", "medium", 8, 9],
    // Sunburst 1K Medium: 1 + 0.48 = 1.48 -> 1.5 (it was 1 + 3 = 4 at 1.5 each)
    ["gpt25Sunburst", gpt25Sunburst, "1K", "medium", 1, 1.5],
    // Sunburst 4K Medium: 1 + 0.70 = 1.70 -> 2
    ["gpt25Sunburst", gpt25Sunburst, "4K", "medium", 1, 2],
  ] as const)(
    "%s %s %s",
    (_name, model, output_resolution, quality, base, two) => {
      const at = (n: number) =>
        credits(model, { output_resolution, quality, images: ids(n) });
      expect(at(0)).toBe(base);
      expect(at(2)).toBe(two);
    },
  );

  it("a full set of 8 references stays small: Sunburst 1K Medium 1 + 8 x 0.24 = 2.92 -> 3", () => {
    expect(
      credits(gpt25Sunburst, {
        output_resolution: "1K",
        quality: "medium",
        images: ids(8),
      }),
    ).toBe(3);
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
    // 0.89 + 0.45 = 1.34, rounded up once to the next half credit
    expect(
      credits(
        flux2Pro,
        { output_resolution: "1K", ...edit },
        {
          inputMegapixels: 1,
        },
      ),
    ).toBe(1.5);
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
    // 0.89 + 12 x 0.45 = 6.29 -> 6.5
    expect(
      credits(
        flux2Pro,
        { output_resolution: "1K", ...edit },
        {
          inputMegapixels: 12,
        },
      ),
    ).toBe(6.5);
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
