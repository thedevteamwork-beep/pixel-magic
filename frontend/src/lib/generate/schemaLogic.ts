import jsonLogic from "json-logic-js";
import type { FieldSchema, JsonLogic, SchemaRule } from "@/lib/api/types";

// Field visibility, required-when and cross-field rules are json-logic in the model schema (`GET /v1/models`),
// so the studio evaluates the very same expressions as the server. This mirrors backend/src/models/schemaLogic.ts:
// both run the cases in schemaLogicCases.json, so they cannot drift.

/** The part of a model schema the logic reads. */
export type LogicSchema = { input: Record<string, FieldSchema>; rules?: SchemaRule[] };

/** Every option's value, every upload field's count, and `category`. */
export type LogicContext = Record<string, unknown>;

export const isUpload = (field: FieldSchema) =>
  field.type === "image" || field.type === "video" || field.type === "audio";

/**
 * The facts an expression sees: options keep their value (a missing one takes the schema's default, as on the
 * server), an upload field becomes its count. `category` is `reference-to-video` with reference images or videos,
 * else `image-to-video` with a start image, else `text-to-video`.
 */
export function buildContext(
  schema: LogicSchema,
  values: Record<string, unknown>,
  counts: Record<string, number>,
): LogicContext {
  const context: LogicContext = {};
  for (const [name, field] of Object.entries(schema.input)) {
    if (isUpload(field)) context[name] = counts[name] ?? 0;
    else context[name] = values[name] ?? ("default" in field ? field.default : undefined);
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

/** Which fields the studio shows: each field's `visible`, evaluated on the raw counts. No `visible` means shown. */
export function visibleFields(
  schema: LogicSchema,
  values: Record<string, unknown>,
  counts: Record<string, number>,
): Record<string, boolean> {
  const context = buildContext(schema, values, counts);
  return Object.fromEntries(
    Object.entries(schema.input).map(([name, field]) => [
      name,
      field.visible === undefined ? true : evaluate(field.visible, context),
    ]),
  );
}

export type SchemaCheck = {
  /** Fields the studio hides now: their files are kept but not sent. */
  hidden: string[];
  /** Fields whose `requiredWhen` is true and that are empty. */
  missing: string[];
  /** The first failing rule's message. */
  message?: string;
};

/**
 * What is wrong with the job the studio would send. A hidden field counts as 0 (its files are not sent), so
 * `rules` and `requiredWhen` see what the server will see.
 */
export function checkSchema(
  schema: LogicSchema,
  values: Record<string, unknown>,
  counts: Record<string, number>,
): SchemaCheck {
  const shown = visibleFields(schema, values, counts);
  const hidden = Object.keys(shown).filter((name) => !shown[name]);
  const sent = { ...counts };
  for (const name of hidden) if (name in sent) sent[name] = 0;
  const context = buildContext(schema, values, sent);
  const missing = Object.entries(schema.input)
    .filter(([name, field]) => {
      if (field.requiredWhen === undefined || !shown[name] || !evaluate(field.requiredWhen, context)) return false;
      const value = context[name];
      return isUpload(field) ? value === 0 : value === undefined || value === null || String(value).trim() === "";
    })
    .map(([name]) => name);
  const message = schema.rules?.find((rule) => evaluate(rule.when, context))?.message;
  return { hidden, missing, message };
}
