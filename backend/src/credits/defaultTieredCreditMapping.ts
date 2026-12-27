import type { TieredCreditMapping } from "./tieredCredits.js";

// The mapping used when TIERED_CREDIT_MAPPING is not set. Every model needs an
// entry: startup prices every job a model can take and stops on a gap.
//
// Credits come from the list price in model_rates.xlsx (credits tab, 6 Dec 2026):
// list price / $0.034 per credit, rounded up under 5 credits and to the nearest
// credit from 5 on. Video is credits per second; a tier that covers several
// sheet rows takes the highest, so no variant sells below its sheet price.
// Input images (the unit `input_images`, counted from the job, rates = provider USD / 0.034 and
// summed unrounded with the base, so the job is rounded up once): GPT Image 2, 2.5 Flare and
// 2.5 Sunburst add 0.24 credits per reference ($0.008 of image input tokens; 0.35 on the 4K
// tiers, $0.012); Seedream 5.5 adds 0.25 ($0.008 = 0.235); Seedream 5.0 Pro adds 0.09 from the
// 2nd image; Grok Imagine Image 0.30 and Grok Imagine Video 1.5 (references only) 0.30.
// Nano Banana, 2, 2.1, and Pro use fal per-output prices converted at $0.034/credit and rounded to
// the nearest 0.05 credit. Nano Banana 2.1 also adds input-image tokens at fal's $1.764/M rate,
// rounded to 0.05 credit per reference and multiplied by output count. Nano Banana, 2, and Pro have
// no separate fal input-image fee.
// `images` means OUTPUT images only. Krea 2 and Flux 2 Pro price an edit (the
// `image` fact); Flux 2 Pro also adds 0.45 credits per input megapixel.
// Reference video: the `video` fact picks the cheaper with-video tier. The Seedance
// models and Kling 4 also bill the video's seconds at the same rate as the output
// seconds, as BytePlus and fal do: their `billing` folds the reference video's seconds
// into `duration`, so the one `duration` meter prices input plus output seconds.
// Not in the sheet, so still on the earlier Pixelbin rates: fluxSchnell,
// seedvr, veo2, veo3Fast, nanoBanana and gpt25Flare.
// The default is the unconditional fallback tier (the other tiers cover the
// remaining values, which startup checks by pricing every job).
// Facts a tier tests come from each model's `billing` in its plugin.
export const DEFAULT_TIERED_CREDIT_MAPPING: TieredCreditMapping = {
  fluxSchnell_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        meters: [
          {
            metric: "images",
            unitSize: 1,
            rate: 1,
            round: "ceil",
          },
        ],
      },
    ],
  },
  kling21_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 8,
            round: "ceil",
          },
        ],
      },
    ],
  },
  nanoBananaPro_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        credits: 8.8,
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
          ],
        },
      },
      {
        name: "Standard Resolution",
        isDefault: true,
        credits: 4.4,
      },
    ],
  },
  nanoBanana2_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        credits: 4.7,
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
          ],
        },
      },
      {
        name: "2K",
        priority: 2,
        credits: 3.55,
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2K",
            },
          ],
        },
      },
      {
        name: "1K",
        priority: 3,
        credits: 2.35,
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1K",
            },
          ],
        },
      },
      {
        name: "0.5K",
        isDefault: true,
        credits: 1.75,
      },
    ],
  },
  gpt2_generate: {
    tiers: [
      {
        name: "4K High",
        priority: 1,
        credits: 12,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.35,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "high",
            },
          ],
        },
      },
      {
        name: "4K Medium",
        priority: 2,
        credits: 3,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.35,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "medium",
            },
          ],
        },
      },
      {
        name: "4K Low",
        priority: 3,
        credits: 1,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.35,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "low",
            },
          ],
        },
      },
      {
        name: "2K High",
        priority: 4,
        credits: 7,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "high",
            },
          ],
        },
      },
      {
        name: "2K Medium",
        priority: 5,
        credits: 2,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "medium",
            },
          ],
        },
      },
      {
        name: "2K Low",
        priority: 6,
        credits: 1,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "low",
            },
          ],
        },
      },
      {
        name: "1K High",
        priority: 7,
        credits: 6,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "high",
            },
          ],
        },
      },
      {
        name: "1K Medium",
        priority: 8,
        credits: 2,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1K",
            },
            {
              fact: "quality",
              operator: "equal",
              value: "medium",
            },
          ],
        },
      },
      {
        name: "1K Low",
        isDefault: true,
        credits: 1,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.24,
            round: "precise",
          },
        ],
      },
    ],
  },
  // Seedream 5.0 Pro (BytePlus): the first input image is free, each one from the 2nd on costs $0.003 = 0.09 credits
  // ($0.003 / $0.034 = 0.088). A meter charges every image, so the "2+ images" tiers take the single-image output price
  // unrounded ($0.045 = 1.32 credits, $0.09 = 2.65) minus one image's 0.09 (1.23 and 2.56): N images then cost
  // base + 0.09 x N = output + 0.09 x (N - 1), rounded up once. With 0 or 1 image the plain tiers below apply.
  seedream5Pro_generate: {
    tiers: [
      {
        name: "1K or 1.5K, 2+ images",
        priority: 1,
        credits: 1.23,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.09, round: "precise" },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "in",
              value: ["1K", "1.5K"],
            },
            {
              fact: "input_images",
              operator: "greaterThanInclusive",
              value: 2,
            },
          ],
        },
      },
      {
        name: "2K, 2+ images",
        priority: 2,
        credits: 2.56,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.09, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            {
              fact: "input_images",
              operator: "greaterThanInclusive",
              value: 2,
            },
          ],
        },
      },
      {
        name: "1K",
        priority: 3,
        credits: 2,
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "1K" }],
        },
      },
      {
        name: "1.5K",
        priority: 4,
        credits: 2,
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1.5K" },
          ],
        },
      },
      { name: "2K", isDefault: true, credits: 3 },
    ],
  },
  // FLUX.2 Pro on fal: $0.03 for the first output megapixel plus $0.015 for every input megapixel, and $0.075 at 2K.
  // Editing (an input image) charges per input MP: $0.015 / $0.034 = 0.441 credits, rounded up to 0.45 credits per
  // input MP. The edit tiers' base is the text-to-image price unrounded ($0.03 = 0.89, $0.075 = 2.21 credits), so one
  // 1 MP input lands on the sheet's edit price (2 and 3 credits) and a 12 MP input costs 6.29 and 7.61 (rounded up once).
  flux2Pro_generate: {
    tiers: [
      {
        name: "2K With input",
        priority: 1,
        credits: 2.21,
        meters: [
          {
            metric: "input_megapixels",
            unitSize: 1,
            rate: 0.45,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "image", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "2K",
        priority: 2,
        credits: 3,
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2K",
            },
          ],
        },
      },
      {
        name: "1K With input",
        priority: 3,
        credits: 0.89,
        meters: [
          {
            metric: "input_megapixels",
            unitSize: 1,
            rate: 0.45,
            round: "precise",
          },
        ],
        conditions: {
          all: [{ fact: "image", operator: "equal", value: true }],
        },
      },
      {
        name: "1K",
        isDefault: true,
        credits: 1,
      },
    ],
  },
  qwen3_generate: {
    tiers: [
      {
        name: "2k",
        priority: 1,
        credits: 3,
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2k",
            },
          ],
        },
      },
      {
        name: "1k",
        isDefault: true,
        credits: 2,
      },
    ],
  },
  // Grok Imagine Image 2.0 (fal): medium quality $0.06 at 1K and $0.08 at 2K, plus $0.01 per input image when editing
  // ($0.01 / $0.034 = 0.29, kept at 0.30 credits). The bases are the unrounded prices (1.76 and 2.35 credits, which round up
  // to the sheet's 2 and 3 with no input) so each input image adds its real 0.30 and not a whole credit.
  grokImagineImage_generate: {
    tiers: [
      {
        name: "2K",
        priority: 1,
        credits: 2.35,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.3, round: "precise" },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2k",
            },
          ],
        },
      },
      {
        name: "1K",
        isDefault: true,
        credits: 1.76,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.3, round: "precise" },
        ],
      },
    ],
  },
  // Krea 2 (fal): medium $0.030 (0.88 credits -> 1), large $0.060 (1.76 -> 2); a style reference adds $0.005 once
  // (0.15 credits), not per image: medium $0.035 = 1.03 -> 2 credits, large $0.065 = 1.91 -> 2. Checked against fal's llms.txt.
  krea2_generate: {
    tiers: [
      {
        name: "Large",
        priority: 1,
        credits: 2,
        conditions: {
          all: [
            {
              fact: "quality",
              operator: "equal",
              value: "large",
            },
          ],
        },
      },
      // A reference image costs 1 more (sheet KREA_MEDIUM_WI); Large costs the same with or without one.
      {
        name: "Medium With reference",
        priority: 2,
        credits: 2,
        conditions: {
          all: [
            { fact: "quality", operator: "equal", value: "medium" },
            { fact: "image", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "Medium",
        isDefault: true,
        credits: 1,
      },
    ],
  },
  kling25_generate: {
    tiers: [
      {
        name: "720p",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
          ],
        },
      },
      {
        name: "1080p",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
      },
    ],
  },
  klingv3_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 12,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4K",
            },
          ],
        },
      },
      {
        name: "1080p Audio On",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "1080p Audio Off",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 4,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "720p Audio On",
        priority: 4,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 4,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "720p Audio Off",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
      },
    ],
  },
  seedance2_generate: {
    tiers: [
      {
        name: "4k With input video",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 14,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4k",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "4k No input video",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 23,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4k",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "1080p With input video",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 7,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "1080p No input video",
        priority: 4,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 11,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "720p With input video",
        priority: 5,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "720p No input video",
        priority: 6,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "480p With input video",
        priority: 7,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "480p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "480p No input video",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
      },
    ],
  },
  seedance25_generate: {
    tiers: [
      {
        name: "720p With input video",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "720p No input video",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 7,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "480p With input video",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "480p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "480p No input video",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 4,
            round: "ceil",
          },
        ],
      },
    ],
  },
  veo31Fast_generate: {
    tiers: [
      {
        name: "Audio On 1080p",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 4,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
          ],
        },
      },
      {
        name: "Audio On 720p",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
          ],
        },
      },
      {
        name: "Audio Off 1080p",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "audio",
              operator: "equal",
              value: false,
            },
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
          ],
        },
      },
      {
        name: "Audio Off 720p",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
      },
    ],
  },
  geminiOmniFlash_generate: {
    tiers: [
      {
        // fal Gemini Omni Flash 1.2 base output rates: 4K $0.2457/s, 1080p $0.1229/s,
        // 720p $0.0819/s, 360p $0.0273/s. Divide by $0.034/credit. Add input-image credits
        // per uploaded image and estimated input-video credits per reference-video second. fal
        // publishes the $1.50/M input-token rate, but not fixed tokens per media unit; see
        // vertexOmniModel.ts for the current planning assumptions. Keep all components precise and
        // ceil the combined job total once.
        name: "4K",
        priority: 1,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
          {
            metric: "duration",
            unitSize: 1,
            rate: 7.25,
            round: "precise",
          },
        ],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4k" }],
        },
      },
      {
        name: "1080p",
        priority: 2,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
          {
            metric: "duration",
            unitSize: 1,
            rate: 3.6,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        priority: 3,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
          {
            metric: "duration",
            unitSize: 1,
            rate: 2.4,
            round: "precise",
          },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "360p",
        isDefault: true,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
          {
            metric: "duration",
            unitSize: 1,
            rate: 0.8,
            round: "precise",
          },
        ],
      },
    ],
  },
  hailuo23_generate: {
    // fal charges a flat price per generation, whatever the length.
    tiers: [{ name: "Basic", isDefault: true, credits: 14 }],
  },
  wan25_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
          ],
        },
      },
      {
        name: "720p",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
      },
    ],
  },
  wan26_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
          ],
        },
      },
      {
        name: "720p",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
      },
    ],
  },
  ltx2Fast_generate: {
    tiers: [
      {
        name: "2160p",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "2160p",
            },
          ],
        },
      },
      {
        name: "1440p",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          any: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1440p",
            },
          ],
        },
      },
      {
        name: "1080p",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
      },
    ],
  },
  pixverse6_generate: {
    tiers: [
      {
        name: "1080p Audio On",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 4,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "1080p Audio Off",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 3,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "720p Audio On",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "720p Audio Off",
        priority: 4,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "540p Audio On",
        priority: 5,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "540p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "540p Audio Off",
        priority: 6,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "540p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "360p Audio On",
        priority: 7,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 2,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "360p",
            },
            {
              fact: "audio",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "360p Audio Off",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 1,
            round: "ceil",
          },
        ],
      },
    ],
  },
  // Pixelbin's KlingO3RefToVideo and Kling3MC rates. Kling3MC is per second of
  // the motion clip (the video follows it), measured from the upload.
  klingO3Ref_generate: {
    tiers: [
      {
        name: "2160p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 12, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2160p" },
          ],
        },
      },
      {
        name: "1080p Audio On",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "audio", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "1080p Audio Off",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "audio", operator: "equal", value: false },
          ],
        },
      },
      {
        name: "720p Audio On",
        priority: 4,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "audio", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p Audio Off",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
      },
    ],
  },
  kling3MC_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
      },
    ],
  },
  // Upscalers. Topaz and SeedVR are Pixelbin's TopazUpscale and SeedvrUpscale
  // rates, in tiers of the result's megapixels (output_megapixels). Pixelbin
  // checks its highest priority first; here 1 is checked first, so the
  // largest tier is priority 1.
  topaz_upscale: {
    tiers: [
      {
        name: "512MP",
        priority: 1,
        credits: 40,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 96,
            },
          ],
        },
      },
      {
        name: "96MP",
        priority: 2,
        credits: 9,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 48,
            },
          ],
        },
      },
      {
        name: "48MP",
        priority: 3,
        credits: 5,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 24,
            },
          ],
        },
      },
      { name: "24MP", isDefault: true, credits: 3 },
    ],
  },
  seedvr_upscale: {
    tiers: [
      {
        name: "96MP",
        priority: 1,
        credits: 100,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 96,
            },
          ],
        },
      },
      {
        name: "48MP",
        priority: 2,
        credits: 20,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 48,
            },
          ],
        },
      },
      {
        name: "24MP",
        priority: 3,
        credits: 10,
        conditions: {
          any: [
            {
              fact: "output_megapixels",
              operator: "greaterThan",
              value: 24,
            },
          ],
        },
      },
      { name: "Standard Resolution", isDefault: true, credits: 5 },
    ],
  },
  // Pixelbin has no rates for these three; provisional flat prices at
  // Pixelbin's ~$0.02 a credit from fal's per-image prices (Recraft Crisp
  // $0.004, Recraft Creative $0.25, Ideogram $0.06). Check before launch.
  recraftCrisp_upscale: {
    tiers: [{ name: "Basic", isDefault: true, credits: 1 }],
  },
  recraftCreative_upscale: {
    tiers: [{ name: "Basic", isDefault: true, credits: 7 }],
  },
  ideogram_upscale: {
    tiers: [{ name: "Basic", isDefault: true, credits: 2 }],
  },
  // Ported from Pixelbin's jiraiya plugins. Rates come from Pixelbin's
  // TIERED_CREDIT_MAPPING where it has the model; the rest are proposals.
  ltx2_generate: {
    tiers: [
      {
        name: "2160p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 7, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2160p" },
          ],
        },
      },
      {
        name: "1440p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1440p" },
          ],
        },
      },
      {
        name: "1080p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  wan22_generate: {
    tiers: [
      {
        name: "720p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "580p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "580p" },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  wan27_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
      },
    ],
  },
  veo2_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 7, round: "ceil" }],
      },
    ],
  },
  veo3Fast_generate: {
    tiers: [
      {
        name: "Audio On",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
        conditions: {
          all: [{ fact: "audio", operator: "equal", value: true }],
        },
      },
      {
        name: "Audio Off",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  veo31_generate: {
    tiers: [
      {
        name: "4k Audio On",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 18, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4k" },
            { fact: "audio", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "4k Audio Off",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 12, round: "ceil" }],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4k" }],
        },
      },
      {
        name: "Audio On",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 12, round: "ceil" }],
        conditions: {
          all: [{ fact: "audio", operator: "equal", value: true }],
        },
      },
      {
        name: "Audio Off",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 6, round: "ceil" }],
      },
    ],
  },
  hailuo2_generate: {
    tiers: [
      {
        name: "Basic",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
      },
    ],
  },
  hailuo3_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4K" }],
        },
      },
      {
        name: "2K",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "2K" }],
        },
      },
      {
        name: "768P",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "768P" },
          ],
        },
      },
      {
        name: "480P",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  kling26_generate: {
    tiers: [
      {
        name: "Audio On",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [{ fact: "audio", operator: "equal", value: true }],
        },
      },
      {
        name: "Audio Off",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
      },
    ],
  },
  kling3_generate: {
    tiers: [
      {
        name: "2160p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 12, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2160p" },
          ],
        },
      },
      {
        name: "1080p Audio On",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "audio", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "1080p Audio Off",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "audio", operator: "equal", value: false },
          ],
        },
      },
      {
        name: "720p Audio On",
        priority: 4,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "audio", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p Audio Off",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
      },
    ],
  },
  // A reference video is cheaper per second (sheet KLING4_*_VP). `duration` carries input plus output seconds (see the model's billing).
  kling4_generate: {
    tiers: [
      {
        name: "1080p With input video",
        priority: 1,
        // fal: $0.141 per billable second = input + output seconds (4.15 credits, sheet 5), so both at 5.
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "video", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p With input video",
        priority: 2,
        // fal: $0.094 per billable second = input + output seconds (2.76 credits, sheet 3), so both at 3.
        // fal bills at least 2x the output seconds: the model's billing passes duration = output + max(output, input).
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "video", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "1080p",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 7, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
      },
    ],
  },
  seedancePro_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 1, round: "ceil" }],
      },
    ],
  },
  seedanceFast_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 1, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 1, round: "ceil" }],
      },
    ],
  },
  // With a reference video BytePlus bills its seconds too: rate x (output seconds + video seconds).
  seedance2Fast_generate: {
    tiers: [
      {
        name: "720p With input video",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "video", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "480p With input video",
        priority: 3,
        meters: [{ metric: "duration", unitSize: 1, rate: 1, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "480p" },
            { fact: "video", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  // With a reference video BytePlus bills its seconds too: rate x (output seconds + video seconds). 480p costs 2 with or without a video.
  // Seedance 2.6 (BytePlus). BytePlus bills each second of the output plus each second of an input video at a price per
  // second that depends on the resolution and on whether the job has an input video (the `video` fact):
  //   720p $0.1522 with video / $0.2544 without, 1080p $0.3767 / $0.6261, 4k $0.6222 / $1.0110 (USD per second).
  // Credits are that price / $0.034, rounded up under 5 credits and to the nearest credit from 5 on, as for 2.5:
  //   720p 4.48 -> 5 / 7.48 -> 7, 1080p 11.08 -> 11 / 18.42 -> 18, 4k 18.30 -> 18 / 29.74 -> 30.
  // The model's `billing` folds the input video's seconds (at least 4, at most 30) into `duration`.
  seedance26_generate: {
    tiers: [
      {
        name: "4k With input video",
        priority: 1,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 18,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4k",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "4k No input video",
        priority: 2,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 30,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "4k",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "1080p With input video",
        priority: 3,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 11,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "1080p No input video",
        priority: 4,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 18,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "1080p",
            },
            {
              fact: "video",
              operator: "equal",
              value: false,
            },
          ],
        },
      },
      {
        name: "720p With input video",
        priority: 5,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 5,
            round: "ceil",
          },
        ],
        conditions: {
          all: [
            {
              fact: "output_resolution",
              operator: "equal",
              value: "720p",
            },
            {
              fact: "video",
              operator: "equal",
              value: true,
            },
          ],
        },
      },
      {
        name: "720p No input video",
        isDefault: true,
        meters: [
          {
            metric: "duration",
            unitSize: 1,
            rate: 7,
            round: "ceil",
          },
        ],
      },
    ],
  },
  seedance25Flash_generate: {
    tiers: [
      {
        name: "720p With input video",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 3, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "video", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p",
        priority: 2,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 2, round: "ceil" }],
      },
    ],
  },
  flux3_generate: {
    tiers: [
      {
        name: "1080p",
        priority: 1,
        meters: [{ metric: "duration", unitSize: 1, rate: 9, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
      },
    ],
  },
  // Grok Imagine Video 1.5 (fal): reference-to-video adds $0.01 per reference image (1-7) = 0.29, kept at 0.30 credits
  // each. A start frame (image-to-video) and text-to-video add nothing, so only the `references` tiers carry the meter.
  // (If a job sends both a start frame and references, the start frame is counted too; the plugin drops it.)
  grokImagine15_generate: {
    tiers: [
      {
        name: "1080p With references",
        priority: 1,
        meters: [
          { metric: "duration", unitSize: 1, rate: 7, round: "ceil" },
          { metric: "input_images", unitSize: 1, rate: 0.3, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
            { fact: "references", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "720p With references",
        priority: 2,
        meters: [
          { metric: "duration", unitSize: 1, rate: 5, round: "ceil" },
          { metric: "input_images", unitSize: 1, rate: 0.3, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
            { fact: "references", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "480p With references",
        priority: 3,
        meters: [
          { metric: "duration", unitSize: 1, rate: 4, round: "ceil" },
          { metric: "input_images", unitSize: 1, rate: 0.3, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "480p" },
            { fact: "references", operator: "equal", value: true },
          ],
        },
      },
      {
        name: "1080p",
        priority: 4,
        meters: [{ metric: "duration", unitSize: 1, rate: 7, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1080p" },
          ],
        },
      },
      {
        name: "720p",
        priority: 5,
        meters: [{ metric: "duration", unitSize: 1, rate: 5, round: "ceil" }],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "720p" },
          ],
        },
      },
      {
        name: "480p",
        isDefault: true,
        meters: [{ metric: "duration", unitSize: 1, rate: 4, round: "ceil" }],
      },
    ],
  },
  seedream45_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        credits: 2,
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4K" }],
        },
      },
      { name: "2K", isDefault: true, credits: 2 },
    ],
  },
  seedream5_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        credits: 2,
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4K" }],
        },
      },
      { name: "2K", isDefault: true, credits: 2 },
    ],
  },
  seedream55_generate: {
    tiers: [
      {
        name: "2K",
        priority: 1,
        credits: 2,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.25, round: "precise" },
        ],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "2K" }],
        },
      },
      {
        name: "1.5K",
        priority: 2,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.25, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1.5K" },
          ],
        },
      },
      {
        name: "1K",
        isDefault: true,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.25, round: "precise" },
        ],
      },
    ],
  },
  flux3Img_generate: {
    tiers: [
      {
        name: "4k",
        priority: 1,
        credits: 18,
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4k" }],
        },
      },
      {
        name: "2k",
        priority: 2,
        credits: 3,
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "2k" }],
        },
      },
      { name: "1k", isDefault: true, credits: 2 },
    ],
  },
  ideogramV4_generate: {
    tiers: [
      {
        name: "High",
        priority: 1,
        credits: 1,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "high" }],
        },
      },
      {
        name: "Medium",
        priority: 2,
        credits: 1,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "medium" }],
        },
      },
      { name: "Low", isDefault: true, credits: 1 },
    ],
  },
  // Recraft V4 (fal): $0.035 with a `style_id`, +$0.005 when none is sent and a style is built from the input images.
  // We never send `style_id`, so every job pays $0.040 = 1.18 credits. That is folded into the base (2 credits is
  // already above it, so no meter and no change in credits).
  recraftV4_generate: {
    tiers: [{ name: "Basic", isDefault: true, credits: 2 }],
  },
  recraftV41_generate: {
    tiers: [{ name: "Basic", isDefault: true, credits: 2 }],
  },
  nanoBanana_generate: {
    // fal Nano Banana (Gemini 2.5 Flash Image): $0.0398 / $0.034 = 1.17, rounded to 1.15 credits.
    tiers: [{ name: "Basic", isDefault: true, credits: 1.15 }],
  },
  nanoBanana21_generate: {
    tiers: [
      {
        name: "4K",
        priority: 1,
        credits: 3.95,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
        ],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "4K" }],
        },
      },
      {
        name: "2K",
        priority: 2,
        credits: 1.75,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
        ],
        conditions: {
          all: [{ fact: "output_resolution", operator: "equal", value: "2K" }],
        },
      },
      {
        name: "1K",
        isDefault: true,
        credits: 1.2,
        meters: [
          {
            metric: "input_images",
            unitSize: 1,
            rate: 0.05,
            round: "precise",
          },
        ],
      },
    ],
  },
  gpt25Flare_generate: {
    tiers: [
      {
        name: "Max",
        priority: 1,
        credits: 60,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "max" }],
        },
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
      {
        name: "XHigh",
        priority: 2,
        credits: 40,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "xhigh" }],
        },
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
      {
        name: "4K High",
        priority: 3,
        credits: 29,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "4K Medium",
        priority: 4,
        credits: 8,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "4K Low",
        priority: 5,
        credits: 4,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "low" },
          ],
        },
      },
      {
        name: "2K High",
        priority: 6,
        credits: 16,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "2K Medium",
        priority: 7,
        credits: 4,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "2K Low",
        priority: 8,
        credits: 4,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "low" },
          ],
        },
      },
      {
        name: "1K High",
        priority: 9,
        credits: 16,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "1K Medium",
        priority: 10,
        credits: 4,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "1K Low",
        isDefault: true,
        credits: 4,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
    ],
  },
  gpt25Sunburst_generate: {
    tiers: [
      {
        name: "Max",
        priority: 1,
        credits: 12,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "max" }],
        },
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
      {
        name: "XHigh",
        priority: 2,
        credits: 5,
        conditions: {
          all: [{ fact: "quality", operator: "equal", value: "xhigh" }],
        },
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
      {
        name: "4K High",
        priority: 3,
        credits: 3,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "4K Medium",
        priority: 4,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "4K Low",
        priority: 5,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.35, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "4K" },
            { fact: "quality", operator: "equal", value: "low" },
          ],
        },
      },
      {
        name: "2K High",
        priority: 6,
        credits: 2,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "2K Medium",
        priority: 7,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "2K Low",
        priority: 8,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "2K" },
            { fact: "quality", operator: "equal", value: "low" },
          ],
        },
      },
      {
        name: "1K High",
        priority: 9,
        credits: 2,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1K" },
            { fact: "quality", operator: "equal", value: "high" },
          ],
        },
      },
      {
        name: "1K Medium",
        priority: 10,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
        conditions: {
          all: [
            { fact: "output_resolution", operator: "equal", value: "1K" },
            { fact: "quality", operator: "equal", value: "medium" },
          ],
        },
      },
      {
        name: "1K Low",
        isDefault: true,
        credits: 1,
        meters: [
          { metric: "input_images", unitSize: 1, rate: 0.24, round: "precise" },
        ],
      },
    ],
  }, // Text. A prompt is written by Gemini 3 Flash (about $0.50 per 1M input tokens, $3 per 1M output tokens):
  // an ad prompt reads the brief, up to three photos and a video, about $0.017 = 0.5 credit at $0.034 a
  // credit; an adapted recipe reads less, about 0.25 credit. A job is priced up to the next half credit,
  // so the second is charged 0.5 too. A failed prompt releases its credits.
  marketingPrompt_advertisement: {
    tiers: [{ name: "Ad prompt", isDefault: true, credits: 0.5 }],
  },
  marketingPrompt_adapt: {
    tiers: [{ name: "Template prompt", isDefault: true, credits: 0.25 }],
  },
};
