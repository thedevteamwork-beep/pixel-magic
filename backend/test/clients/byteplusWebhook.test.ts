import { describe, expect, it } from "vitest";
import {
  bytePlusWebhookToken,
  bytePlusWebhookUrl,
  isValidBytePlusWebhookToken,
} from "../../src/clients/byteplusWebhook.js";
import { makeDeps } from "../helpers/app.js";

const config = makeDeps().deps.config;
const JOB = "7f4b6a58-0d6f-4a3e-9d3c-6f5a1b2c3d4e";
const OTHER_JOB = "11111111-1111-4111-8111-111111111111";

describe("BytePlus webhook token", () => {
  it("accepts the token made for the same job", () => {
    const token = bytePlusWebhookToken(config, JOB);
    expect(isValidBytePlusWebhookToken(config, JOB, token)).toBe(true);
  });

  it("rejects it for another job", () => {
    const token = bytePlusWebhookToken(config, JOB);
    expect(isValidBytePlusWebhookToken(config, OTHER_JOB, token)).toBe(false);
  });

  it("rejects a wrong, empty or differently sized token", () => {
    for (const token of ["", "abc", "0".repeat(64), "x".repeat(200)]) {
      expect(isValidBytePlusWebhookToken(config, JOB, token)).toBe(false);
    }
  });

  it("rejects a token made under another key", () => {
    const token = bytePlusWebhookToken(
      { ...config, BYTEPLUS_ARK_API_KEY: "other-key" },
      JOB,
    );
    expect(isValidBytePlusWebhookToken(config, JOB, token)).toBe(false);
  });

  it("builds the callback URL with the job id and its token", () => {
    expect(bytePlusWebhookUrl(config, JOB)).toBe(
      `https://api.test/webhooks/byteplus?jobId=${JOB}&token=${bytePlusWebhookToken(config, JOB)}`,
    );
  });
});
