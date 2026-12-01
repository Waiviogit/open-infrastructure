import { z } from 'zod';

import { API_KEY_LABEL_MAX_CHARS } from './api-keys.constants';
import type { ApiKey, ApiKeyList, CreatedApiKey, RateLimitStatus } from './api-key.types';

/** Same rule as auth-api `POST /api-keys`. */
export const apiKeyLabelSchema = z.string().trim().min(1).max(API_KEY_LABEL_MAX_CHARS);

/** Same rule as auth-api: 12 lower-case hex characters. */
export const apiKeyIdSchema = z.string().regex(/^[0-9a-f]{12}$/);

export const apiKeySchema: z.ZodType<ApiKey> = z.object({
  keyId: z.string(),
  preview: z.string(),
  label: z.string(),
  createdAt: z.string(),
});

export const apiKeyListSchema: z.ZodType<ApiKeyList> = z.object({
  items: z.array(apiKeySchema),
  maxActive: z.number().int(),
});

export const createdApiKeySchema: z.ZodType<CreatedApiKey> = z.object({
  keyId: z.string(),
  preview: z.string(),
  label: z.string(),
  createdAt: z.string(),
  key: z.string(),
});

/** query-api answers in snake_case; the UI uses camelCase. */
export const rateLimitStatusSchema: z.ZodType<RateLimitStatus> = z
  .object({
    tier: z.enum(['standard', 'anon']),
    limits: z.object({ per_minute: z.number().int(), per_day: z.number().int() }),
    usage: z.object({ minute: z.number().int(), day: z.number().int() }).nullable(),
  })
  .transform((raw) => ({
    tier: raw.tier,
    limits: { perMinute: raw.limits.per_minute, perDay: raw.limits.per_day },
    usage: raw.usage,
  }));
