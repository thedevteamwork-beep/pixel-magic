import type { ImageSize } from "../lib/imageSize.js";
import type {
  BillingFacts,
  FieldSchema,
  ModelDefinition,
  UploadRule,
} from "../models/types.js";
import { isUploadField } from "../models/schemaGenerator.js";

// `GET /v1/models` shows the cheapest and the dearest job, and startup checks
// that every job is priced in range, by pricing every job a model can take:
// each option combination at each upload count. A model with more
// combinations than this is a startup error.
export const MAX_BILLING_SAMPLES = 50_000;

type OptionValue = string | number | boolean;

/**
 * Input sizes a model priced by image size is checked at: from a small
 * photo to a very large scan, so every size tier is reached.
 */
/** Clip lengths a model priced by its clip is checked at, from a short clip to the longest. */
export const SAMPLE_VIDEO_SECONDS: readonly number[] = [1, 5, 10, 20, 30];

/**
 * Total seconds of reference videos a model priced by them is checked at: none,
 * a short clip, a typical total and the longest totals the models take.
 */
export const SAMPLE_REFERENCE_VIDEO_SECONDS: readonly number[] = [0, 5, 15, 30];

/** Total megapixels of input images a model priced by them is checked at: none, one, a few, many. */
export const SAMPLE_INPUT_MEGAPIXELS: readonly number[] = [0, 1, 4, 16];

export const SAMPLE_IMAGE_SIZES: readonly ImageSize[] = [
  { width: 512, height: 512 },
  { width: 1024, height: 1024 },
  { width: 2048, height: 1536 },
  { width: 4096, height: 3072 },
  { width: 8192, height: 8192 },
];

/**
 * The whole numbers from min to max. It stops one past the cap: a longer
 * list is too many combinations anyway, and is never built.
 */
function wholeNumbers(min: number, max: number): number[] {
  const values: number[] = [];
  for (let n = Math.ceil(min); n <= max; n++) {
    if (values.length > MAX_BILLING_SAMPLES) break;
    values.push(n);
  }
  return values;
}

/**
 * The upload counts a model is priced at, as one count per field. A model
 * with one upload field gets every count from its minimum to its maximum. A
 * model with several gets, per field, its minimum (0 when optional), 1 and its
 * maximum, in every combination; when that is more than `budget`, each field
 * is varied on its own with the others at their minimum, plus every field at
 * its maximum. Either way each field is sampled at 0 (if it can be left out),
 * at 1 and at its maximum, so a tier conditioned on any upload field is reached.
 */
export function uploadCountPlan(
  rules: readonly UploadRule[],
  budget: number,
): Record<string, number>[] {
  // 1. The counts each field is sampled at.
  const choices = rules.map((rule) => {
    if (rules.length === 1) return wholeNumbers(rule.min, rule.max);
    const counts = [rule.min, 1, rule.max].filter(
      (n) => n >= rule.min && n <= rule.max,
    );
    return [...new Set(counts)];
  });
  // 2. Every combination, when there are few enough.
  const full = choices.reduce((n, c) => n * c.length, 1);
  if (full <= budget) {
    return choices.reduce<Record<string, number>[]>(
      (plans, counts, i) =>
        plans.flatMap((plan) =>
          counts.map((n) => ({ ...plan, [rules[i]!.field]: n })),
        ),
      [{}],
    );
  }
  // 3. Otherwise one field at a time, then all at the maximum.
  const atMin = Object.fromEntries(rules.map((r) => [r.field, r.min]));
  const plans = [atMin];
  rules.forEach((rule, i) => {
    for (const n of choices[i]!) {
      if (n !== rule.min) plans.push({ ...atMin, [rule.field]: n });
    }
  });
  plans.push(Object.fromEntries(rules.map((r) => [r.field, r.max])));
  return plans;
}

/** Stands in for what a user types in a required free-text option; a price can't depend on it. */
const FREE_TEXT_SAMPLE = "sample";

/**
 * The values one option can take. `undefined` means "left out", which a
 * string with no default allows unless it is required.
 */
function optionChoices(field: FieldSchema): (OptionValue | undefined)[] {
  const canLeaveOut =
    field.type === "string" &&
    field.default === undefined &&
    field.required !== true;
  // 1. an enum: each value, and left out when it can be
  if (field.type === "string" && field.enum) {
    const values: (OptionValue | undefined)[] = [...field.enum];
    if (canLeaveOut) values.push(undefined);
    return values;
  }
  // 2. required free text: a sample text, since it can't be left out
  if (field.type === "string" && field.required) return [FREE_TEXT_SAMPLE];
  // 3. other free text: its default, or left out when it has none
  if (field.type === "string") return [field.default];
  // 4. an integer: every value from minimum to maximum
  if (field.type === "integer") {
    return wholeNumbers(field.minimum, field.maximum);
  }
  // 5. a boolean: both
  if (field.type === "boolean") return [true, false];
  // 6. the image is not an option; the upload count covers it
  return [];
}

/**
 * Every job a model can take, as the facts it is priced on: each combination
 * of its options (the prompt and the image aside) at each upload count from
 * `uploads.min` to `uploads.max`, built the way a job's facts are. Throws,
 * naming the model, above MAX_BILLING_SAMPLES combinations.
 */
export function billingSamples(model: ModelDefinition): BillingFacts[] {
  // Step 1: the choices for each option, and the upload counts.
  const options: [string, (OptionValue | undefined)[]][] = [];
  for (const [name, field] of Object.entries(model.schema.input)) {
    if (name === "prompt" || isUploadField(field)) continue;
    // A field the model doesn't count as an option can't change the price.
    if (!(name in model.options.shape)) continue;
    options.push([name, optionChoices(field)]);
  }
  const sizes: (ImageSize | undefined)[] = model.pricedByImageSize
    ? [...SAMPLE_IMAGE_SIZES]
    : [undefined];
  const lengths: (number | undefined)[] = model.pricedByVideoLength
    ? [...SAMPLE_VIDEO_SECONDS]
    : [undefined];
  const referenceSeconds: (number | undefined)[] =
    model.pricedByReferenceVideoLength
      ? [...SAMPLE_REFERENCE_VIDEO_SECONDS]
      : [undefined];
  const megapixels: (number | undefined)[] = model.pricedByInputMegapixels
    ? [...SAMPLE_INPUT_MEGAPIXELS]
    : [undefined];
  const optionCombos = options.reduce(
    (n, [, choices]) => n * choices.length,
    1,
  );
  const otherSamples =
    sizes.length * lengths.length * referenceSeconds.length * megapixels.length;
  const uploadPlan = uploadCountPlan(
    model.uploads,
    Math.floor(MAX_BILLING_SAMPLES / Math.max(1, optionCombos * otherSamples)),
  );

  // Step 2: count the combinations before building any.
  let count = uploadPlan.length * otherSamples;
  for (const [, choices] of options) count *= choices.length;
  if (count > MAX_BILLING_SAMPLES) {
    throw new Error(
      `Model ${model.key} has more than ${MAX_BILLING_SAMPLES} option and upload combinations to price`,
    );
  }
  if (count === 0) {
    throw new Error(`Model ${model.key} has no option or upload combination`);
  }

  // Step 3: every combination of options, then each at every upload count.
  let combos: Record<string, OptionValue>[] = [{}];
  for (const [name, choices] of options) {
    combos = combos.flatMap((combo) =>
      choices.map((value) =>
        value === undefined ? combo : { ...combo, [name]: value },
      ),
    );
  }
  return uploadPlan.flatMap((uploads) => {
    const uploadCount = Object.values(uploads).reduce((a, b) => a + b, 0);
    return sizes.flatMap((imageSize) =>
      lengths.flatMap((videoSeconds) =>
        referenceSeconds.flatMap((referenceVideoSeconds) =>
          megapixels.flatMap((inputMegapixels) =>
            combos.map((combo) =>
              model.billingInputs({
                options: model.options.parse(combo),
                uploadCount,
                uploads,
                ...(imageSize ? { imageSize } : {}),
                ...(videoSeconds ? { videoSeconds } : {}),
                ...(referenceVideoSeconds !== undefined
                  ? { referenceVideoSeconds }
                  : {}),
                ...(inputMegapixels !== undefined ? { inputMegapixels } : {}),
              }),
            ),
          ),
        ),
      ),
    );
  });
}
