import Transport from "winston-transport";
import type { Config } from "../../src/config.js";
import type { Deps } from "../../src/deps.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "../../src/credits/defaultTieredCreditMapping.js";
import { createLogger } from "../../src/logger.js";
import { listModels } from "../../src/models/registry.js";
import { loadCreditMapping } from "../../src/services/credits/estimate.js";
import { FakePaddle } from "../fakes/paddle.js";
import { FakeBytePlus } from "../fakes/byteplus.js";
import { FakeFal } from "../fakes/fal.js";
import { FakeGemini } from "../fakes/gemini.js";
import { FakeQueue } from "../fakes/tasks.js";
import { FakeStorage } from "../fakes/storage.js";
import { FakeWeb } from "../fakes/web.js";
import { testJwks } from "./auth.js";
import { TEST_DATABASE_URL, testDb } from "./db.js";
import { testFalKeys } from "./falWebhook.js";

export class TestClock {
  private current = new Date("2026-03-10T12:00:00Z");
  now(): Date {
    return new Date(this.current.getTime());
  }
  set(d: Date): void {
    this.current = new Date(d.getTime());
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

class MemoryTransport extends Transport {
  constructor(private readonly sink: Record<string, unknown>[]) {
    super();
  }
  override log(info: Record<string, unknown>, next: () => void): void {
    this.sink.push(info);
    next();
  }
}

export function makeDeps(overrides: Partial<Deps> = {}): {
  deps: Deps;
  paddle: FakePaddle;
  storage: FakeStorage;
  fal: FakeFal;
  byteplus: FakeBytePlus;
  queue: FakeQueue;
  web: FakeWeb;
  clock: TestClock;
  logs: Array<Record<string, unknown>>;
} {
  const logs: Array<Record<string, unknown>> = [];
  const paddle = new FakePaddle();
  const storage = new FakeStorage();
  const fal = new FakeFal();
  const byteplus = new FakeBytePlus();
  const queue = new FakeQueue();
  const clock = new TestClock();
  const config: Config = {
    MODE: "api",
    PORT: 8080,
    NODE_ENV: "test",
    LOG_LEVEL: "debug",
    DATABASE_URL: TEST_DATABASE_URL,
    DATABASE_MIGRATION_URL: TEST_DATABASE_URL,
    DB_POOL_MAX: 5,
    SUPABASE_URL: "https://test.supabase.co",
    CORS_ORIGINS: [],
    PADDLE_API_KEY: "test-paddle-key",
    PADDLE_WEBHOOK_SECRET: "test_secret",
    PADDLE_ENV: "sandbox",
    FREE_PLAN_NAME: "free",
    CARRYOVER_VALIDITY_DAYS: 30,
    PLAN_CHANGE_LOCK_MINUTES: 60,
    CHECKOUT_REUSE_MINUTES: 30,
    RENEWAL_GRACE_MINUTES: 60,
    SUPABASE_SECRET_KEY: "test-supabase-secret",
    FAL_KEY: "test-fal-key",
    BYTEPLUS_ARK_API_KEY: "test-byteplus-key",
    BYTEPLUS_VIDEO_URL:
      "https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks",
    BYTEPLUS_IMAGE_URL:
      "https://ark.ap-southeast.bytepluses.com/api/v3/images/generations",
    MARKETING_PROMPT_MODEL: "gemini-3.1-flash-lite",
    MARKETING_PROMPTS_PER_HOUR: 120,
    MARKETING_IMPORTS_PER_HOUR: 30,
    API_PUBLIC_URL: "https://api.test",
    WORKER_URL: "https://worker.test",
    STORAGE_BUCKET_INPUTS: "inputs",
    STORAGE_BUCKET_OUTPUTS: "outputs",
    FAL_WEBHOOK_USER_ID: "fal-user",
    FAL_JWKS_URL: "https://rest.fal.ai/.well-known/jwks.json",
    TASKS_MODE: "http",
    TASKS_QUEUE_GENERATION: "generation",
    TASKS_QUEUE_FINALIZATION: "finalization",
    MAX_ACTIVE_JOBS_PER_USER: 4,
    UPLOAD_MAX_BYTES: 31457280,
    UPLOAD_MIME_TYPES: ["image/png", "image/jpeg", "image/webp"],
    UPLOAD_VIDEO_MAX_BYTES: 104857600,
    UPLOAD_VIDEO_MIME_TYPES: ["video/mp4", "video/quicktime"],
    UPLOAD_AUDIO_MAX_BYTES: 15728640,
    UPLOAD_AUDIO_MIME_TYPES: [
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
    ],
    PROJECT_UPLOAD_URL_TTL_SECONDS: 86400,
  };
  const deps: Deps = {
    config,
    db: testDb,
    logger: createLogger("debug", [new MemoryTransport(logs)]),
    paddle,
    storage,
    fal,
    byteplus,
    gemini: new FakeGemini(),
    queue,
    web: new FakeWeb(),
    falKeys: testFalKeys,
    clock,
    jwks: testJwks,
    ...overrides,
    // The same startup check as createDeps, for an override too.
    creditMapping: loadCreditMapping(
      overrides.creditMapping ?? DEFAULT_TIERED_CREDIT_MAPPING,
      listModels(),
    ),
  };
  return {
    deps,
    paddle,
    storage: deps.storage as FakeStorage,
    fal: deps.fal as FakeFal,
    byteplus: deps.byteplus as FakeBytePlus,
    queue: deps.queue as FakeQueue,
    web: deps.web as FakeWeb,
    clock,
    logs,
  };
}
