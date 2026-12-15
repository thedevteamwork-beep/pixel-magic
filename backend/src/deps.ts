import { createRemoteJWKSet, type JWTVerifyGetKey } from "jose";
import type { Knex } from "knex";
import type winston from "winston";
import {
  createBytePlusClient,
  type BytePlusClient,
} from "./clients/byteplus.js";
import { createFalClient, type FalClient } from "./clients/fal.js";
import { createVertexClient, type VertexClient } from "./clients/vertex.js";
import {
  createFalKeySource,
  type FalPublicKeys,
} from "./clients/falWebhook.js";
import {
  createGeminiClientFromConfig,
  type GeminiClient,
} from "./clients/gemini.js";
import { createPaddleClient, type PaddleClient } from "./clients/paddle.js";
import {
  createSupabaseStorage,
  type StorageClient,
} from "./clients/storage.js";
import { createTaskQueue, type TaskQueue } from "./clients/tasks.js";
import { createWebFetcher, type WebFetcher } from "./clients/web.js";
import { DEFAULT_TIERED_CREDIT_MAPPING } from "./credits/defaultTieredCreditMapping.js";
import type { TieredCreditMapping } from "./credits/tieredCredits.js";
import type { Config } from "./config.js";
import { createDb } from "./db/knex.js";
import type { Clock } from "./lib/time.js";
import { systemClock } from "./lib/time.js";
import { createLogger } from "./logger.js";
import { listModels } from "./models/registry.js";
import { loadCreditMapping } from "./services/credits/estimate.js";

export type Deps = {
  config: Config;
  db: Knex;
  logger: winston.Logger;
  paddle: PaddleClient;
  storage: StorageClient;
  fal: FalClient;
  vertex?: VertexClient;
  byteplus: BytePlusClient;
  /** Gemini on Vertex. Null when GCP_PROJECT_ID is not set. */
  gemini: GeminiClient | null;
  falKeys: FalPublicKeys;
  queue: TaskQueue;
  /** Fetches outside links, refusing private and metadata addresses. */
  web: WebFetcher;
  clock: Clock;
  jwks: JWTVerifyGetKey;
  creditMapping: TieredCreditMapping;
};

export function createDeps(config: Config): Deps {
  // A bad mapping, or one that prices any job out of range, stops the app
  // here, before it serves a request.
  const creditMapping = loadCreditMapping(
    config.TIERED_CREDIT_MAPPING ?? DEFAULT_TIERED_CREDIT_MAPPING,
    listModels(),
  );
  const logger = createLogger(config.LOG_LEVEL);
  const vertex =
    config.GCP_PROJECT_ID && config.VERTEX_OUTPUT_BUCKET
      ? createVertexClient(config)
      : undefined;
  return {
    config,
    db: createDb(config.DATABASE_URL, config.DB_POOL_MAX),
    logger,
    paddle: createPaddleClient(config),
    storage: createSupabaseStorage(config),
    fal: createFalClient(config),
    vertex,
    byteplus: createBytePlusClient(config),
    gemini: createGeminiClientFromConfig(config, vertex),
    falKeys: createFalKeySource(config.FAL_JWKS_URL, systemClock),
    queue: createTaskQueue(config, logger),
    web: createWebFetcher(),
    clock: systemClock,
    jwks: createRemoteJWKSet(
      new URL(`${config.SUPABASE_URL}/auth/v1/.well-known/jwks.json`),
    ),
    creditMapping,
  };
}
