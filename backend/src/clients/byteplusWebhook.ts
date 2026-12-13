import { createHmac, timingSafeEqual } from "node:crypto";
import type { Config } from "../config.js";

/**
 * BytePlus does not sign its callbacks, so the callback URL carries a token only we can make:
 * an HMAC of the job id under our API key. The callback body is never trusted either: finalize asks BytePlus itself.
 */
export function bytePlusWebhookToken(config: Config, jobId: string): string {
  return createHmac("sha256", config.BYTEPLUS_ARK_API_KEY)
    .update(`byteplus-callback:${jobId}`)
    .digest("hex");
}

export function bytePlusWebhookUrl(config: Config, jobId: string): string {
  const token = bytePlusWebhookToken(config, jobId);
  return `${config.API_PUBLIC_URL}/webhooks/byteplus?jobId=${jobId}&token=${token}`;
}

export function isValidBytePlusWebhookToken(
  config: Config,
  jobId: string,
  token: string,
): boolean {
  const expected = Buffer.from(bytePlusWebhookToken(config, jobId));
  const given = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
