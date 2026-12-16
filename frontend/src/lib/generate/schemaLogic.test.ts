import { describe, expect, it } from "vitest";
import { checkSchema, visibleFields, type LogicSchema } from "./schemaLogic";
import cases from "./schemaLogicCases.json";

// The same cases run in backend/test/models/schemaLogic.test.ts (test/fixtures/schemaLogicCases.json): keep the
// two files identical so the studio and the server agree.
type Case = {
  name: string;
  schema: unknown;
  counts: Record<string, number>;
  options: Record<string, unknown>;
  message: string | null;
  missing?: string[];
  visible?: Record<string, boolean>;
};

describe("schema logic cases (shared with the backend)", () => {
  it.each(cases as unknown as Case[])("$name", (c) => {
    const schema = c.schema as LogicSchema;
    const check = checkSchema(schema, c.options, c.counts);
    expect(check.message).toBe(c.message ?? undefined);
    if (c.missing) expect(check.missing).toEqual(c.missing);
    if (c.visible) expect(visibleFields(schema, c.options, c.counts)).toEqual(c.visible);
  });
});

describe("hidden fields", () => {
  const schema: LogicSchema = {
    input: {
      reference_videos: { type: "video", description: "", required: false, maxItems: 3, supportedContentTypes: [] },
      reference_audio: {
        type: "audio",
        description: "",
        required: false,
        maxItems: 1,
        supportedContentTypes: [],
        visible: { "!==": [{ var: "category" }, "reference-to-video"] },
      },
    },
    rules: [
      {
        when: {
          and: [{ ">": [{ var: "reference_videos" }, 0] }, { ">": [{ var: "reference_audio" }, 0] }],
        },
        message: "Reference audio can't be used with reference videos. Remove one or the other.",
      },
    ],
  };

  it("counts a hidden field as 0, so its kept files do not fail a rule", () => {
    const check = checkSchema(schema, {}, { reference_videos: 1, reference_audio: 1 });
    expect(check.hidden).toEqual(["reference_audio"]);
    expect(check.message).toBeUndefined();
  });

  it("shows the field again, and applies the rules, once it is visible", () => {
    const check = checkSchema(schema, {}, { reference_audio: 1 });
    expect(check.hidden).toEqual([]);
    expect(check.message).toBeUndefined();
  });
});
