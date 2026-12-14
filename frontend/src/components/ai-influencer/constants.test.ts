import { describe, expect, it } from "vitest";
import { validateFields } from "@/lib/validation/validators";
import { archetypes, defaultTraits, MAX_NAME_LENGTH, textFieldRules, traitGroups, type TextValues } from "./constants";

describe("textFieldRules", () => {
  it("lets the name be left empty", () => {
    expect(validateFields<TextValues>({ name: "", extra: "" }, textFieldRules).ok).toBe(true);
    expect(validateFields<TextValues>({ name: "M", extra: "" }, textFieldRules).ok).toBe(true);
  });

  it("still caps the name's length", () => {
    const tooLong = validateFields<TextValues>({ name: "x".repeat(MAX_NAME_LENGTH + 1), extra: "" }, textFieldRules);
    expect(tooLong.ok).toBe(false);
  });
});

describe("archetypes", () => {
  const options = Object.fromEntries(
    traitGroups.flatMap((group) => group.fields).map((field) => [field.key, field.options.map((o) => o.value)]),
  );

  it("has unique ids and titles", () => {
    expect(new Set(archetypes.map((item) => item.id)).size).toBe(archetypes.length);
    expect(new Set(archetypes.map((item) => item.title)).size).toBe(archetypes.length);
  });

  it("only uses traits that exist as options in the left-side sections, so picking one checks them", () => {
    for (const item of archetypes) {
      for (const [key, value] of Object.entries(item.traits)) {
        expect(options[key], `${item.id}: ${key} is not a trait`).toBeDefined();
        expect(options[key], `${item.id}: ${key}=${value} is not an option`).toContain(value);
      }
    }
  });

  it("sets every trait the options cover (except the optional face direction), so the whole look is checked", () => {
    const keys = Object.keys(defaultTraits).filter((key) => key in options && key !== "pose");
    for (const item of archetypes) {
      expect(
        Object.keys(item.traits)
          .filter((key) => key !== "pose")
          .sort(),
        item.id,
      ).toEqual([...keys].sort());
    }
  });
});
