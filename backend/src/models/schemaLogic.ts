import jsonLogic from "json-logic-js";
import { isUploadField } from "./schemaGenerator.js";
import type { JsonLogic, ModelSchema } from "./types.js";

// Cross-field rules, field visibility and conditional requirements are data in
// the model schema (json-logic), so the studio can evaluate the very same
// expressions as the server. The frontend has a copy of this module
// (frontend/src/lib/generate/schemaLogic.ts); both run the shared cases in
// test/fixtures/schemaLogicCases.json.

/** The operators a schema may use. metaSchema.ts rejects any other. */
export const ALLOWED_OPERATORS = [
  "var",
  "==",
  "===",
  "!=",
  "!==",
  "!",
  "!!",
  "and",
  "or",
  "if",
  ">",
  ">=",
  "<",
  "<=",
  "in",
] as const;

export type Category =
  "text-to-video" | "image-to-video" | "reference-to-video";

/** Every option's value, every upload field's count, and `category`. */
export type LogicContext = Record<string, unknown>;

function countOf(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

/**
 * The facts an expression sees. `input` is a validated job input: options
 * keep the value as sent (defaults applied) and an upload field becomes its
 * count. `category` is `reference-to-video` with reference images or videos,
 * else `image-to-video` with a start image, else `text-to-video`.
 */
export function buildContext(
  schema: ModelSchema,
  input: Record<string, unknown>,
): LogicContext {
  const context: LogicContext = {};
  for (const [name, field] of Object.entries(schema.input)) {
    context[name] = isUploadField(field) ? countOf(input[name]) : input[name];
  }
  const count = (name: string) => (context[name] as number | undefined) ?? 0;
  context.category =
    count("reference_images") > 0 || count("reference_videos") > 0
      ? "reference-to-video"
      : count("image") > 0
        ? "image-to-video"
        : "text-to-video";
  return context;
}

export function evaluate(logic: JsonLogic, context: LogicContext): boolean {
  return Boolean(jsonLogic.apply(logic as never, context));
}

/** The message of the first rule the input breaks, or undefined. */
export function ruleProblem(
  schema: ModelSchema,
  input: Record<string, unknown>,
): string | undefined {
  const context = buildContext(schema, input);
  return schema.rules?.find((rule) => evaluate(rule.when, context))?.message;
}

/** The fields whose `requiredWhen` is true and that the input leaves empty. */
export function missingRequired(
  schema: ModelSchema,
  input: Record<string, unknown>,
): string[] {
  const context = buildContext(schema, input);
  return Object.entries(schema.input)
    .filter(([name, field]) => {
      if (field.requiredWhen === undefined) return false;
      if (!evaluate(field.requiredWhen, context)) return false;
      const value = context[name];
      return isUploadField(field)
        ? value === 0
        : value === undefined || value === null || String(value).trim() === "";
    })
    .map(([name]) => name);
}

/** The first problem `rules` or `requiredWhen` find in a validated input, in words the user can act on. */
export function schemaProblem(
  schema: ModelSchema,
  input: Record<string, unknown>,
): string | undefined {
  const missing = missingRequired(schema, input)[0];
  if (missing) return `Add ${missing.replaceAll("_", " ")} to continue.`;
  return ruleProblem(schema, input);
}
