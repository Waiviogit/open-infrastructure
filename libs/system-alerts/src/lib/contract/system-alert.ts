import { z } from 'zod';
import { buildRedisKey } from '@opden-data-layer/common';

/**
 * Operator alert contract shared by every producer (all apps, plus the copy in
 * open-data-layer-specialists) and the notifications ops Telegram bot.
 * @see docs/spec/system-alerts.md
 */
export const SYSTEM_ALERT_SEVERITIES = [
  'critical',
  'error',
  'warn',
  'info',
] as const;

export type SystemAlertSeverity = (typeof SYSTEM_ALERT_SEVERITIES)[number];

export const SYSTEM_ALERT_CATEGORIES = [
  'crash',
  'http',
  'infra',
  'external-api',
  'job',
  'stuck-loop',
  'health',
] as const;

export type SystemAlertCategory = (typeof SYSTEM_ALERT_CATEGORIES)[number];

export interface SystemAlertError {
  readonly name: string;
  readonly message: string;
  readonly stack?: string;
}

export interface SystemAlert {
  /** Nx project name of the producer, e.g. `query-api`. */
  readonly source: string;
  readonly severity: SystemAlertSeverity;
  readonly title: string;
  readonly lines: readonly string[];
  readonly occurredAt: string;
  readonly category?: SystemAlertCategory;
  /** Stable hash used for throttling repeats of the same failure. */
  readonly fingerprint?: string;
  readonly error?: SystemAlertError;
  /** Flat diagnostic context: env, host, version, route, api, credential name, job, … */
  readonly context?: Readonly<Record<string, string>>;
  /** Occurrences suppressed by the throttle since the previous delivered alert. */
  readonly repeatCount?: number;
}

export const SYSTEM_ALERT_STREAM_KEY = buildRedisKey(
  'notifications',
  'queue',
  'system-alerts',
);

export const SYSTEM_ALERT_CONSUMER_GROUP = 'system-alerts-ops';

export const SYSTEM_ALERT_STREAM_DATA_FIELD = 'payload';

/** Approximate MAXLEN for XADD so the stream stays bounded. */
export const SYSTEM_ALERT_STREAM_MAX_LEN = 10_000;

export const systemAlertSchema = z.object({
  source: z.string().min(1),
  severity: z.enum(SYSTEM_ALERT_SEVERITIES),
  title: z.string().min(1),
  lines: z.array(z.string()),
  occurredAt: z.string().min(1),
  category: z.enum(SYSTEM_ALERT_CATEGORIES).optional(),
  fingerprint: z.string().min(1).optional(),
  error: z
    .object({
      name: z.string(),
      message: z.string(),
      stack: z.string().optional(),
    })
    .optional(),
  context: z.record(z.string(), z.string()).optional(),
  repeatCount: z.number().int().nonnegative().optional(),
});
