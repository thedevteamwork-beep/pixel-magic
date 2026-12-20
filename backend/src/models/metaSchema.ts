import { z } from "zod";
import { UNIT_NAMES } from "../credits/units.js";
import { ALLOWED_OPERATORS } from "./schemaLogic.js";
import { ESTIMATE_MEASURES, type ModelSchema } from "./types.js";

// The allowed properties of a model schema, in the same order as types.ts.
// Every object is strict, so a typo in a model file stops the app at startup.

// A json-logic expression; fieldLogic and the rules below are checked further in validateModelSchema.
const logic = z.json();
const fieldLogic = {
  visible: logic.optional(),
  requiredWhen: logic.optional(),
};

const stringField = z.strictObject({
  ...fieldLogic,
  type: z.literal("string"),
  description: z.string(),
  enum: z.array(z.string()).optional(),
  default: z.string().optional(),
  required: z.boolean().optional(),
  maxLength: z.number().optional(),
});

const integerField = z.strictObject({
  ...fieldLogic,
  type: z.literal("integer"),
  description: z.string(),
  minimum: z.number(),
  maximum: z.number(),
  default: z.number(),
});

const booleanField = z.strictObject({
  ...fieldLogic,
  type: z.literal("boolean"),
  description: z.string(),
  default: z.boolean(),
});

// Limits on what a user may upload. maxFileBytes and maxTotalBytes fit every upload field; the pixel keys fit images, the duration
// keys fit video and audio; the rule on uploadField below keeps each to its own type.
const pixelLimits = z.strictObject({
  minWidth: z.number().positive().optional(),
  minHeight: z.number().positive().optional(),
  maxWidth: z.number().positive().optional(),
  maxHeight: z.number().positive().optional(),
});

const durationLimits = z.strictObject({
  minSeconds: z.number().positive().optional(),
  maxSeconds: z.number().positive().optional(),
  maxTotalSeconds: z.number().positive().optional(),
});

const limits = z.strictObject({
  maxFileBytes: z.number().positive().optional(), // fits images, video and audio
  maxTotalBytes: z.number().positive().optional(), // fits images, video and audio
  ...pixelLimits.shape,
  ...durationLimits.shape,
});

const uploadField = z
  .strictObject({
    ...fieldLogic,
    type: z.enum(["image", "video", "audio"]),
    description: z.string(),
    required: z.boolean(),
    maxItems: z.number(),
    supportedContentTypes: z.array(z.string()),
    limits: limits.optional(),
  })
  .superRefine((f, ctx) => {
    if (!f.limits) return;
    // 1. an image field takes no duration limits
    // 2. a video or audio field takes no pixel limits
    const wrongKeys =
      f.type === "image"
        ? Object.keys(durationLimits.shape)
        : Object.keys(pixelLimits.shape);
    for (const key of wrongKeys) {
      if (key in f.limits) {
        ctx.addIssue({
          code: "custom",
          path: ["limits", key],
          message: `${key} is not allowed on a ${f.type} field`,
        });
      }
    }
  });

// One of the field shapes, picked by its `type`.
const field = z.union([stringField, integerField, booleanField, uploadField]);

const fieldKey = z.string().regex(/^[a-zA-Z0-9_]+$/);

const info = z.strictObject({
  name: z.string(),
  displayName: z.string(),
  kind: z.enum(["image", "video", "upscale", "text"]),
  category: z.array(z.string()),
  description: z.string(),
  bannerImage: z.string().optional(),
  logo: z.string().optional(),
});

const output = z.strictObject({
  description: z.string(),
  mimeTypes: z.array(z.string()),
});

const billing = z.strictObject({
  units: z.array(z.enum(UNIT_NAMES)).min(1),
  estimate: z.array(z.enum(ESTIMATE_MEASURES)).optional(),
});

const rule = z.strictObject({ when: logic, message: z.string() });

const modelSchema = z.strictObject({
  info,
  input: z.record(fieldKey, field),
  rules: z.array(rule).optional(),
  output,
  billing,
});

/** Checks a model's schema. Throws a message naming the model and the path. */
export function validateModelSchema(key: string, schema: unknown): ModelSchema {
  const fail = (path: string, message: string): never => {
    throw new Error(`Model ${key} schema invalid: ${path}: ${message}`);
  };

  // Step 1: only the allowed properties, with the right types.
  const result = modelSchema.safeParse(schema);
  if (!result.success) {
    const issue = result.error.issues[0]!;
    return fail(issue.path.join(".") || "(root)", issue.message);
  }
  const parsed = result.data;

  // Step 2: rules the shape alone cannot express.
  // 1. a model takes at most one video field (audio fields are not counted)
  const videos = Object.values(parsed.input).filter((f) => f.type === "video");
  if (videos.length > 1) {
    fail("input", "at most one video field is allowed");
  }
  // 2. billing units are not repeated
  if (new Set(parsed.billing.units).size !== parsed.billing.units.length) {
    fail("billing.units", "must not contain duplicate units");
  }
  // 2b. estimate measures are not repeated
  const estimate = parsed.billing.estimate ?? [];
  if (new Set(estimate).size !== estimate.length) {
    fail("billing.estimate", "must not contain duplicate measures");
  }
  for (const [name, f] of Object.entries(parsed.input)) {
    // 3. an enum's default must be one of the enum values
    if (f.type === "string" && f.enum && f.default !== undefined) {
      if (!f.enum.includes(f.default)) {
        fail(`input.${name}.default`, "must be one of the enum values");
      }
    }
    // 4. minimum <= default <= maximum
    if (
      f.type === "integer" &&
      !(f.minimum <= f.default && f.default <= f.maximum)
    ) {
      fail(`input.${name}.default`, "must be between minimum and maximum");
    }
  }
  // 5. every expression uses only allowed operators and names real facts
  const names = new Set([...Object.keys(parsed.input), "category"]);
  const checkLogic = (path: string, expression: unknown): void => {
    const problem = logicProblem(expression, names);
    if (problem) fail(path, problem);
  };
  for (const [name, f] of Object.entries(parsed.input)) {
    if (f.visible !== undefined) checkLogic(`input.${name}.visible`, f.visible);
    if (f.requiredWhen !== undefined) {
      checkLogic(`input.${name}.requiredWhen`, f.requiredWhen);
    }
  }
  // 6. a rule's message is not blank
  for (const [i, r] of (parsed.rules ?? []).entries()) {
    checkLogic(`rules.${i}.when`, r.when);
    if (r.message.trim().length === 0) {
      fail(`rules.${i}.message`, "must not be blank");
    }
  }
  return parsed;
}

const OPERATORS: readonly string[] = ALLOWED_OPERATORS;

/** What is wrong with a json-logic expression, or undefined when it is fine. */
function logicProblem(
  expression: unknown,
  names: ReadonlySet<string>,
): string | undefined {
  if (Array.isArray(expression)) {
    for (const item of expression) {
      const problem = logicProblem(item, names);
      if (problem) return problem;
    }
    return undefined;
  }
  if (typeof expression !== "object" || expression === null) return undefined;
  const entries = Object.entries(expression);
  if (entries.length !== 1) return "an operation has exactly one operator";
  const [operator, args] = entries[0]!;
  if (!OPERATORS.includes(operator)) {
    return `operator "${operator}" is not allowed`;
  }
  if (operator === "var") {
    const name = Array.isArray(args) ? args[0] : args;
    if (typeof name !== "string" || !names.has(name)) {
      return `var must name an input field or category, got ${JSON.stringify(name)}`;
    }
    return undefined;
  }
  return logicProblem(args, names);
}
