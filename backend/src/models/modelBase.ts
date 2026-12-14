import type { ImageSize } from "../lib/imageSize.js";
import {
  inputValidator,
  optionsValidator,
  uploadRules,
} from "./schemaGenerator.js";
import type { BillingFacts, ModelDefinition, ModelSchema } from "./types.js";

export type BillingInput = {
  options: Record<string, unknown>;
  uploadCount: number;
  /** The input image's size, for a model with `pricedByImageSize`. */
  imageSize?: ImageSize;
  /** The input clip's length in seconds, for a model with `pricedByVideoLength`. */
  videoSeconds?: number;
};

/** What every model states, whichever provider runs it. */
export type ModelBaseConfig = {
  /** The plugin and operation in `POST /v1/jobs/:plugin/:operation`. */
  plugin: string;
  operation: string;
  schema: ModelSchema;
  /**
   * The facts the credit mapping prices on. Defaults to the options plus
   * `image` (whether there are uploads). Add `images` or `duration` for the
   * metered units, and rename facts the mapping names differently.
   */
  billing?: (p: BillingInput) => BillingFacts;
  /** Priced by the input clip's length (see ModelDefinition). */
  pricedByVideoLength?: boolean;
  /** Priced by the input image's size (see ModelDefinition). */
  pricedByImageSize?: boolean;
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

export function modelBase(
  config: ModelBaseConfig,
  defaultTimeoutMinutes: number,
): ModelBase {
  const { schema, pricePerImage } = config;
  const billing =
    config.billing ??
    (({ options, uploadCount }: BillingInput) => ({
      ...options,
      image: uploadCount > 0,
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
    uploads: uploadRules(schema),
    options: optionsValidator(schema),
    billingInputs: ({ options, uploadCount, imageSize, videoSeconds }) =>
      billing({
        options: options as Record<string, unknown>,
        uploadCount,
        imageSize,
        videoSeconds,
      }),
    pricedByImageSize: config.pricedByImageSize ?? false,
    pricedByVideoLength: config.pricedByVideoLength ?? false,
    priceMultiplier: (facts) => {
      if (!pricePerImage) return 1;
      const count = Number(facts[pricePerImage.countField]);
      return Number.isInteger(count) && count > 0 ? count : 1;
    },
    timeoutMinutes: config.timeoutMinutes ?? defaultTimeoutMinutes,
  };
}
