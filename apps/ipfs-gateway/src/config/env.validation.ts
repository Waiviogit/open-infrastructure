import {
  INTERNAL_API_KEY_MIN_LENGTH,
  RATE_LIMIT_MODES,
} from '@opden-data-layer/clients';
import { z } from 'zod';

import {
  DEFAULT_UPLOADS_PER_DAY,
  DEFAULT_UPLOADS_PER_MINUTE,
} from '../constants/upload-rate-limit.constants';

function positiveInt(fallback: number) {
  return z.coerce.number().int().positive().optional().default(fallback);
}

export const ipfsGatewayConfigSchema = z.object({
  /** Must match auth-api JWT_SECRET for access token verification. */
  JWT_SECRET: z.string().min(1),
  PORT: z.coerce.number().optional().default(7300),
  IPFS_API_URL: z.string().url().default('http://localhost:5001'),
  IPFS_GATEWAY_URL: z.string().url().optional(),
  /** Comma-separated peer ipfs-gateway base URLs (e.g. http://host:7300/ipfs-gateway) */
  IPFS_PEER_URLS: z.string().optional(),
  PIN_SYNC_INTERVAL_MS: z.coerce.number().optional().default(300_000),
  /** Shared ODL Redis (db0); used for operator system alerts. */
  REDIS_URI: z.string().min(1).default('redis://localhost:6379'),
  /** `off` (default): uploads not counted. `observe`: count and log, never block. `enforce`: 429. */
  UPLOAD_RATE_LIMIT_MODE: z.enum(RATE_LIMIT_MODES).optional().default('off'),
  UPLOAD_RATE_LIMIT_PER_MINUTE: positiveInt(DEFAULT_UPLOADS_PER_MINUTE),
  UPLOAD_RATE_LIMIT_PER_DAY: positiveInt(DEFAULT_UPLOADS_PER_DAY),
  /**
   * Shared service key (same value in auth-api, query-api, web). As `X-API-Key` it uploads
   * without limit; ipfs-gateway also sends it to auth-api to verify `opin_sk_` keys.
   * Unset = API key uploads answer 503.
   */
  INTERNAL_API_KEY: z
    .string()
    .optional()
    .transform((s) => (s?.trim() ? s.trim() : undefined))
    .pipe(z.string().min(INTERNAL_API_KEY_MIN_LENGTH).optional()),
  /** auth-api base URL (no path), for API key verification. */
  AUTH_API_BASE_URL: z
    .string()
    .url()
    .optional()
    .default('http://localhost:7100'),
});

export type IpfsGatewayEnv = z.infer<typeof ipfsGatewayConfigSchema>;

export function validateIpfsGatewayEnv(
  config: Record<string, unknown>,
): IpfsGatewayEnv {
  const result = ipfsGatewayConfigSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Config validation error: ${result.error.message}`);
  }
  return result.data;
}
