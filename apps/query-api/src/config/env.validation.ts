import { z } from 'zod';
import {
  HIVE_ENGINE_HISTORY_NODES,
  HIVE_ENGINE_NODES,
  INTERNAL_API_KEY_MIN_LENGTH,
  RATE_LIMIT_MODES,
} from '@opden-data-layer/clients';

import {
  DEFAULT_ANON_PER_DAY,
  DEFAULT_ANON_PER_MINUTE,
  DEFAULT_STANDARD_PER_DAY,
  DEFAULT_STANDARD_PER_MINUTE,
} from '../constants/rate-limit.constants';

function positiveInt(fallback: number) {
  return z.coerce.number().int().positive().optional().default(fallback);
}

const DEFAULT_HIVE_ENGINE_NODES = [...HIVE_ENGINE_NODES];
const DEFAULT_HIVE_ENGINE_HISTORY_NODES = [...HIVE_ENGINE_HISTORY_NODES];

export const queryApiConfigSchema = z.object({
  REDIS_URI: z.string().optional().default('redis://localhost:6379'),
  POSTGRES_HOST: z.string().min(1).optional().default('localhost'),
  POSTGRES_PORT: z.coerce.number().optional().default(5432),
  POSTGRES_DATABASE: z.string().min(1).optional().default('odl'),
  POSTGRES_USER: z.string().min(1).optional().default('postgres'),
  POSTGRES_PASSWORD: z.string().optional(),
  POSTGRES_POOL_MAX: z.coerce.number().optional().default(10),
  GOVERNANCE_OBJECT_ID: z.string().optional().default(''),
  /** Public origin for ipfs-gateway content URLs (no trailing path). CID images: `{origin}/ipfs-gateway/content/image/{cid}`. */
  IPFS_CONTENT_BASE_URL: z.string().url().optional(),
  /**
   * HTTPS origin for object canonical when `objects_core.canonical` is null;
   * must match chain-indexer / scheduler fallback.
   */
  SITE_CANONICAL_FALLBACK_ORIGIN: z
    .url()
    .optional()
    .default('https://example.com'),
  /** Must match auth-api JWT_SECRET for access token verification. */
  JWT_SECRET: z.string().min(1),
  /** Hive RPC client / URL rotation (optional; aligns with chain-indexer). */
  HIVE_CACHE_PREFIX: z.string().optional(),
  HIVE_CACHE_TTL_SECONDS: z.coerce.number().optional(),
  HIVE_MAX_RESPONSE_TIME_MS: z.coerce.number().optional(),
  HIVE_URL_ROTATION_DB: z.coerce.number().optional(),
  EXCHANGE_RATE_HOST_BASE_URL: z
    .url()
    .optional()
    .default('https://api.exchangerate.host'),
  EXCHANGE_RATE_ACCESS_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  HIVE_ENGINE_NODES: z
    .string()
    .optional()
    .transform((s) => {
      if (!s || s.trim().length === 0) {
        return [...DEFAULT_HIVE_ENGINE_NODES];
      }
      const parsed = s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      return parsed.length > 0 ? parsed : [...DEFAULT_HIVE_ENGINE_NODES];
    }),
  HIVE_ENGINE_HISTORY_NODES: z
    .string()
    .optional()
    .transform((s) => {
      if (!s || s.trim().length === 0) {
        return [...DEFAULT_HIVE_ENGINE_HISTORY_NODES];
      }
      const parsed = s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      return parsed.length > 0 ? parsed : [...DEFAULT_HIVE_ENGINE_HISTORY_NODES];
    }),
  HIVE_ENGINE_HISTORY_CACHE_PREFIX: z
    .string()
    .optional()
    .default('query-api:hive-engine-history'),
  HIVE_ENGINE_HISTORY_MAX_RESPONSE_TIME_MS: z.coerce.number().optional().default(8000),
  HIVE_ENGINE_HISTORY_URL_ROTATION_DB: z.coerce.number().optional().default(0),
  CURRENCY_EXTERNAL_REQUEST_TIMEOUT_MS: z.coerce.number().optional().default(12_000),
  HIVE_ENGINE_CONVERT_BASE_URL: z
    .url()
    .optional()
    .default('https://converter-api.hive-engine.com/api/convert/'),
  TRIBALDEX_BASE_URL: z.url().optional().default('https://api.tribaldex.com'),
  /** Waivio engine-statistic service (WAIV holders / monthly active accounts). */
  ENGINE_STATISTIC_BASE_URL: z
    .url()
    .optional()
    .default('https://engine.waivio.com/engine-statistic'),
  ETH_GATEWAY_BASE_URL: z.url().optional().default('https://ethgw.hive-engine.com'),
  CHANGELLY_PRIVATE_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  CHANGELLY_BASE_URL: z
    .url()
    .optional()
    .default('https://api.changelly.com/v2'),
  GEOIP_DB_PATH: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  TRUST_PROXY: z.coerce.number().int().min(0).optional().default(0),
  INSTACART_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  INSTACART_HOST: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .pipe(z.string().optional().default('connect.dev.instacart.tools')),
  GOOGLE_PLACES_API_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  GOOGLE_PLACES_BASE_URL: z
    .url()
    .optional()
    .default('https://places.googleapis.com/v1'),
  OPENAI_API_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  OPENAI_MODEL: z.string().optional().default('gpt-5.6-luna'),
  /** Shared with apps/web: authorizes POST /query/v1/internal/system-alerts. Unset = endpoint disabled. */
  SYSTEM_ALERTS_INGEST_TOKEN: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined)),
  /** `off` (default): no counting. `observe`: count and log, never block. `enforce`: 429 over the limit. */
  RATE_LIMIT_MODE: z.enum(RATE_LIMIT_MODES).optional().default('off'),
  /**
   * Shared with apps/web: sent as `X-API-Key`, never rate limited. Required for `enforce`,
   * otherwise the site itself would hit the anonymous limit.
   */
  INTERNAL_API_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .pipe(z.string().min(INTERNAL_API_KEY_MIN_LENGTH).optional()),
  RATE_LIMIT_STANDARD_PER_MINUTE: positiveInt(DEFAULT_STANDARD_PER_MINUTE),
  RATE_LIMIT_STANDARD_PER_DAY: positiveInt(DEFAULT_STANDARD_PER_DAY),
  RATE_LIMIT_ANON_PER_MINUTE: positiveInt(DEFAULT_ANON_PER_MINUTE),
  RATE_LIMIT_ANON_PER_DAY: positiveInt(DEFAULT_ANON_PER_DAY),
}).superRefine((env, ctx) => {
  if (env.RATE_LIMIT_MODE === 'enforce' && !env.INTERNAL_API_KEY) {
    ctx.addIssue({
      code: 'custom',
      path: ['INTERNAL_API_KEY'],
      message: 'INTERNAL_API_KEY is required when RATE_LIMIT_MODE=enforce',
    });
  }
});

export type QueryApiConfig = z.infer<typeof queryApiConfigSchema>;

export function validateQueryApi(
  config: Record<string, unknown>,
): QueryApiConfig {
  const result = queryApiConfigSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Config validation error: ${result.error.message}`);
  }
  return result.data;
}
