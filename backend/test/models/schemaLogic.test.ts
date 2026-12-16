import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateModelSchema } from "../../src/models/metaSchema.js";
import { getOperation, listModels } from "../../src/models/registry.js";
import {
  buildContext,
  evaluate,
  missingRequired,
  ruleProblem,
} from "../../src/models/schemaLogic.js";
import type { JsonLogic, ModelSchema } from "../../src/models/types.js";

// The same cases live in frontend/src/lib/generate/schemaLogicCases.json: both packages must agree.
type Case = {
  name: string;
  schema: Record<string, unknown>;
  counts: Record<string, number>;
  options: Record<string, unknown>;
  message: string | null;
  missing?: string[];
  visible?: Record<string, boolean>;
};
const cases: Case[] = JSON.parse(
  readFileSync(
    new URL("../fixtures/schemaLogicCases.json", import.meta.url),
    "utf8",
  ),
);

/** The validated input a job has: options, and an array of ids per upload field. */
function inputOf(c: Case): Record<string, unknown> {
  const input: Record<string, unknown> = { ...c.options };
  for (const [name, count] of Object.entries(c.counts)) {
    input[name] = Array.from({ length: count }, (_, i) => `id${i}`);
  }
  return input;
}

describe("schema logic cases", () => {
  it.each(cases)("$name", (c) => {
    const schema = c.schema as unknown as ModelSchema;
    const input = inputOf(c);
    expect(ruleProblem(schema, input)).toBe(c.message ?? undefined);
    if (c.missing) expect(missingRequired(schema, input)).toEqual(c.missing);
    if (c.visible) {
      const context = buildContext(schema, input);
      for (const [name, expected] of Object.entries(c.visible)) {
        const logic = schema.input[name]!.visible;
        expect(logic === undefined ? true : evaluate(logic, context)).toBe(
          expected,
        );
      }
    }
  });
});

describe("the models' schema rules", () => {
  it("every model's schema passes the meta schema", () => {
    for (const m of listModels()) validateModelSchema(m.key, m.schema);
  });

  it("Wan 2.6 hides reference audio only in reference-to-video", () => {
    const wan26 = getOperation("wan26", "generate")!;
    const visible = wan26.schema.input.reference_audio!.visible as JsonLogic;
    expect(evaluate(visible, buildContext(wan26.schema, {}))).toBe(true);
    expect(
      evaluate(
        visible,
        buildContext(wan26.schema, { reference_videos: ["a"] }),
      ),
    ).toBe(false);
  });
});

describe("metaSchema checks expressions", () => {
  const base = (extra: Record<string, unknown>) => ({
    info: {
      name: "x_y",
      displayName: "X",
      kind: "video",
      category: ["text-to-video"],
      description: "x",
    },
    input: { duration: { type: "string", description: "d" } },
    output: { description: "o", mimeTypes: ["video/mp4"] },
    billing: { units: ["duration"] },
    ...extra,
  });

  it("accepts a rule over a known field", () => {
    validateModelSchema(
      "x_y",
      base({
        rules: [{ when: { "===": [{ var: "duration" }, "5"] }, message: "m" }],
      }),
    );
  });

  it("rejects an operator outside the whitelist", () => {
    expect(() =>
      validateModelSchema(
        "x_y",
        base({
          rules: [{ when: { cat: [{ var: "duration" }, "5"] }, message: "m" }],
        }),
      ),
    ).toThrow(/operator "cat" is not allowed/);
  });

  it("rejects a var that names no field", () => {
    expect(() =>
      validateModelSchema(
        "x_y",
        base({ rules: [{ when: { var: "nope" }, message: "m" }] }),
      ),
    ).toThrow(/var must name an input field or category/);
  });

  it("rejects a blank message", () => {
    expect(() =>
      validateModelSchema(
        "x_y",
        base({ rules: [{ when: { var: "category" }, message: "  " }] }),
      ),
    ).toThrow(/must not be blank/);
  });
});
