import type { Deps } from "../../deps.js";
import { AppError } from "../../lib/errors.js";
import type { ImageSize } from "../../lib/imageSize.js";
import { billingSamples } from "../../credits/billingSamples.js";
import {
  priceTier,
  validateCreditMapping,
  type TieredCreditMapping,
} from "../../credits/tieredCredits.js";
import {
  optionsIn,
  uploadIdsIn,
  uploadIdsOf,
} from "../../models/schemaGenerator.js";
import { schemaProblem } from "../../models/schemaLogic.js";
import type { BillingFacts, ModelDefinition } from "../../models/types.js";

/**
 * What a job is measured by, for a model priced on its input: the image's size
 * (an upscaler) or the clip's length (motion control). Measured from the upload
 * when a job is created; as the client states it for an estimate.
 */
export type JobMeasures = {
  imageSize?: ImageSize;
  videoSeconds?: number;
  /** Total seconds of the reference videos, for a model priced by them (`pricedByReferenceVideoLength`). */
  referenceVideoSeconds?: number;
  /** Total megapixels of the input images, for a model with the unit `input_megapixels`. */
  inputMegapixels?: number;
  /** Stands in for the count of uploaded images, for an estimate only: job creation counts the uploads. */
  inputImages?: number;
};

/** Pricing only needs the mapping. */
type PricingDeps = Pick<Deps, "creditMapping">;

const MAX_CREDITS = 2147483647; // a sane ceiling for one job
/** A job is priced in steps of this many credits: the price is rounded up to the next step. */
export const CREDIT_STEP = 0.5;

/** The price rounded up to the next half credit (0.27 → 0.5, 1.23 → 1.5, 2 → 2). */
export function roundUpToStep(total: number): number {
  return Math.ceil(total / CREDIT_STEP) * CREDIT_STEP;
}

/**
 * Prices one job from its facts. The tier total can be fractional; it is
 * rounded up to the next half credit here, once. A price below one step or
 * above the ceiling is a mapping bug. Startup prices every job a model can
 * take (see `loadCreditMapping`), so this check is a backstop: if it fails,
 * the estimate and job creation both throw.
 */
function priceJob(
  deps: PricingDeps,
  model: ModelDefinition,
  facts: BillingFacts,
): {
  credits: number;
  tier: string;
  baseCredits: number;
  breakdown: ReturnType<typeof priceTier>["breakdown"];
} {
  const entry = deps.creditMapping[model.key];
  if (!entry) throw new Error(`No credit mapping for model ${model.key}`);
  const { tier, total, baseCredits, breakdown } = priceTier(entry, facts);
  const credits = roundUpToStep(total);
  if (!(credits >= CREDIT_STEP) || credits > MAX_CREDITS) {
    throw new Error(
      `TIERED_CREDIT_MAPPING invalid (${model.key}, tier ${tier}): prices the job ${JSON.stringify(facts)} at ${total} credits; it must be ${CREDIT_STEP} to ${MAX_CREDITS}`,
    );
  }
  return { credits, tier, baseCredits, breakdown };
}

/**
 * The price of one job, from the same input the job is created with. Job
 * creation and the estimate endpoint both call this, so what is shown is
 * what is reserved. `creditsPerJob` is `baseCredits` plus every breakdown
 * item's credits, rounded up once, times `images` for a model priced per
 * image (several images cost the price of one each). Upload ids are counted, never looked up:
 * a model priced by its input is given `measures` (see JobMeasures).
 */
export function estimateCredits(
  deps: PricingDeps,
  model: ModelDefinition,
  rawInput: unknown,
  measures: JobMeasures = {},
): {
  creditsPerJob: number;
  tier: string;
  baseCredits: number;
  breakdown: ReturnType<typeof priceTier>["breakdown"];
  /** The images the price is for: the tier prices one, the job pays for each. */
  images: number;
} {
  const input = model.input.parse(rawInput);
  const problem =
    schemaProblem(model.schema, input) ?? model.checkInput?.(input);
  if (problem) throw new AppError(422, "VALIDATION_FAILED", problem);
  const {
    imageSize,
    videoSeconds,
    referenceVideoSeconds,
    inputMegapixels,
    inputImages,
  } = measures;
  if (model.pricedByImageSize && !imageSize) {
    throw new AppError(
      422,
      "VALIDATION_FAILED",
      "This model is priced by the image's size: send imageSize",
    );
  }
  if (model.pricedByVideoLength && !videoSeconds) {
    throw new AppError(
      422,
      "VALIDATION_FAILED",
      "This model is priced by the clip's length: send videoSeconds",
    );
  }
  const facts = model.billingInputs({
    options: optionsIn(model.uploads, input),
    uploadCount: uploadIdsIn(model.uploads, input).length,
    uploads: Object.fromEntries(
      model.uploads.map((rule) => [
        rule.field,
        uploadIdsOf(rule, input).length,
      ]),
    ),
    ...(model.pricedByImageSize ? { imageSize } : {}),
    ...(model.pricedByVideoLength ? { videoSeconds } : {}),
    // Left out, a measure counts as none (a model priced by it with nothing attached).
    ...(model.pricedByReferenceVideoLength ? { referenceVideoSeconds } : {}),
    ...(model.pricedByInputMegapixels ? { inputMegapixels } : {}),
    ...(inputImages !== undefined ? { inputImages } : {}),
  });
  const { credits, tier, baseCredits, breakdown } = priceJob(
    deps,
    model,
    facts,
  );
  const images = model.priceMultiplier(facts);
  return {
    creditsPerJob: credits * images,
    tier,
    baseCredits,
    breakdown,
    images,
  };
}

// Ranges by mapping, then model key. A mapping is fixed once loaded, and
// pricing every job takes a while (PixVerse alone has ~11k combinations), so
// each range is worked out once, at startup, not on every GET /v1/models.
const rangeCache = new WeakMap<
  TieredCreditMapping,
  Map<string, { min: number; max: number }>
>();

/**
 * The cheapest and the dearest job for `GET /v1/models`: the lowest and the
 * highest price over every option combination and upload count.
 */
export function creditRange(
  deps: PricingDeps,
  model: ModelDefinition,
): { min: number; max: number } {
  let ranges = rangeCache.get(deps.creditMapping);
  if (!ranges) rangeCache.set(deps.creditMapping, (ranges = new Map()));
  const cached = ranges.get(model.key);
  if (cached) return cached;
  let min = Infinity;
  let max = -Infinity;
  for (const facts of billingSamples(model)) {
    const credits =
      priceJob(deps, model, facts).credits * model.priceMultiplier(facts);
    min = Math.min(min, credits);
    max = Math.max(max, credits);
  }
  const range = { min, max };
  ranges.set(model.key, range);
  return range;
}

/**
 * The credit mapping the app runs with, checked at startup. After
 * `validateCreditMapping`, every job each model can take is priced (via
 * `creditRange`), so a mapping that would price any job outside 1 to
 * MAX_CREDITS stops the app here, naming the model and the tier, instead of
 * failing requests later.
 */
export function loadCreditMapping(
  mapping: unknown,
  models: ModelDefinition[],
): TieredCreditMapping {
  const creditMapping = validateCreditMapping(mapping, models);
  for (const model of models) creditRange({ creditMapping }, model);
  return creditMapping;
}
