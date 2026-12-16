import type { ImageSize } from "../lib/imageSize.js";
import {
  inputValidator,
  optionsValidator,
  uploadRules,
} from "./schemaGenerator.js";
import type {
  BillingFacts,
  ModelDefinition,
  ModelSchema,
  UploadRule,
} from "./types.js";

export type BillingInput = {
  options: Record<string, unknown>;
  uploadCount: number;
  /** How many uploads each field has: field name -> count. `{}` when none. */
  uploads: Record<string, number>;
  /** The input image's size, for a model with `pricedByImageSize`. */
  imageSize?: ImageSize;
  /** The input clip's length in seconds, for a model with `pricedByVideoLength`. */
  videoSeconds?: number;
  /** The total seconds of the job's reference videos, for a model with `pricedByReferenceVideoLength`. Server-measured. */
  referenceVideoSeconds?: number;
};

/** What every model states, whichever provider runs it. */
export type ModelBaseConfig = {
  /** The plugin and operation in `POST /v1/jobs/:plugin/:operation`. */
  plugin: string;
  operation: string;
  schema: ModelSchema;
  /**
   * The facts the credit mapping prices on. Defaults to the options plus
   * `image` (whether any image field has an upload; videos and audio do not
   * count). Add `images` or `duration` for the metered units, and rename
   * facts the mapping names differently. The units `input_images`,
   * `input_megapixels` are added for you when the schema's `billing.units`
   * declares them, so a billing function never sets them.
   * A model with `pricedByReferenceVideoLength` gets `referenceVideoSeconds`
   * and folds it into `duration` itself.
   */
  billing?: (p: BillingInput) => BillingFacts;
  /** Priced by the input clip's length (see ModelDefinition). */
  pricedByVideoLength?: boolean;
  /** Priced by the input image's size (see ModelDefinition). */
  pricedByImageSize?: boolean;
  /**
   * Billed for the seconds of its reference videos (see ModelDefinition). The
   * server measures them and `billing` gets them as `referenceVideoSeconds`.
   */
  pricedByReferenceVideoLength?: boolean;
  /**
   * The mapping prices one image and a job asking for several pays for each:
   * the option holding the count (e.g. "num_images"). Its value must be in the
   * billing facts, which the default billing (the options) includes.
   */
  pricePerImage?: { countField: string };
  /** A rule that spans several fields; see ModelDefinition. */
  checkInput?: (input: Record<string, unknown>) => string | undefined;
  /** Past this, a job fails even if the provider is still working. */
  timeoutMinutes?: number;
};

/** The part of a model that does not depend on its provider: how it validates input and how it is priced. */
export type ModelBase = Omit<
  ModelDefinition,
  | "requestPrediction"
  | "checkPredictionStatus"
  | "getPredictionResult"
  | "cancelPrediction"
  | "parseOutput"
>;

function legacyCounts(
  rules: readonly UploadRule[],
  uploadCount: number,
): Record<string, number> {
  const rule = rules.find((r) => r.kind === "image") ?? rules[0];
  return rule && uploadCount > 0 ? { [rule.field]: uploadCount } : {};
}

export function modelBase(
  config: ModelBaseConfig,
  defaultTimeoutMinutes: number,
): ModelBase {
  const { schema, pricePerImage } = config;
  const uploads = uploadRules(schema);
  const units = schema.billing.units;
  // The count of uploads in the fields of one kind.
  const countOf = (kind: "image", counts: Record<string, number>) =>
    uploads
      .filter((rule) => rule.kind === kind)
      .reduce((sum, rule) => sum + (counts[rule.field] ?? 0), 0);
  const billing =
    config.billing ??
    (({ options, uploads: counts }: BillingInput) => ({
      ...options,
      // Per field: a video-only or audio-only job is not an image job.
      image: countOf("image", counts) > 0,
    }));

  return {
    plugin: config.plugin,
    operation: config.operation,
    key: schema.info.name,
    kind: schema.info.kind,
    displayName: schema.info.displayName,
    schema,
    input: inputValidator(schema),
    checkInput: config.checkInput,
    uploads,
    options: optionsValidator(schema),
    billingInputs: ({
      options,
      uploadCount,
      // A caller that gives only the total (`uploadCount`) has them in the model's first image field, or its first field.
      uploads: counts = legacyCounts(uploads, uploadCount),
      imageSize,
      videoSeconds,
      referenceVideoSeconds,
      inputMegapixels,
      inputImages,
    }) => {
      const facts: BillingFacts = {
        ...billing({
          options: options as Record<string, unknown>,
          uploadCount,
          uploads: counts,
          imageSize,
          videoSeconds,
          referenceVideoSeconds,
        }),
      };
      // The new units are added from what the job is, after the model's own
      // facts, so a model only declares them.
      if (units.includes("input_images")) {
        facts.input_images = inputImages ?? countOf("image", counts);
      }
      if (units.includes("input_megapixels")) {
        facts.input_megapixels = inputMegapixels ?? 0;
      }
      return facts;
    },
    pricedByImageSize: config.pricedByImageSize ?? false,
    pricedByVideoLength: config.pricedByVideoLength ?? false,
    pricedByReferenceVideoLength: config.pricedByReferenceVideoLength ?? false,
    pricedByInputMegapixels: units.includes("input_megapixels"),
    priceMultiplier: (facts) => {
      if (!pricePerImage) return 1;
      const count = Number(facts[pricePerImage.countField]);
      return Number.isInteger(count) && count > 0 ? count : 1;
    },
    timeoutMinutes: config.timeoutMinutes ?? defaultTimeoutMinutes,
  };
}
