import { buildRedisKey } from '@opden-data-layer/common';

const LIB = 'system-alerts';

/** One delivered alert per fingerprint per window; repeats are counted. */
export const SYSTEM_ALERT_THROTTLE_SEC = 600;
/** Repeat counters outlive the window so the next delivered alert can carry them. */
export const SYSTEM_ALERT_REPEAT_TTL_SEC = SYSTEM_ALERT_THROTTLE_SEC * 2;
export const SYSTEM_ALERT_MAX_STACK_CHARS = 3000;
export const SYSTEM_ALERT_MAX_MESSAGE_CHARS = 1000;
/** How long a crash handler waits for pending alerts before the process exits. */
export const SYSTEM_ALERT_FLUSH_TIMEOUT_MS = 3000;
/** In-process throttle entries kept when Redis is unreachable. */
export const SYSTEM_ALERT_MEMORY_THROTTLE_MAX_ENTRIES = 1000;
/** Redis outages shorter than this are not reported. */
export const REDIS_OUTAGE_ALERT_MIN_MS = 10_000;

export const systemAlertRedisKey = {
  throttle: (fingerprint: string) =>
    buildRedisKey(LIB, 'lock', 'throttle', fingerprint),
  repeatCount: (fingerprint: string) =>
    buildRedisKey(LIB, 'cache', 'repeat', fingerprint),
} as const;

export const SYSTEM_ALERTS_OPTIONS = Symbol('SYSTEM_ALERTS_OPTIONS');
export const SYSTEM_ALERT_SINK = Symbol('SYSTEM_ALERT_SINK');

export interface SystemAlertsModuleOptions {
  /** Nx project name of the host app, e.g. `query-api`. */
  readonly source: string;
}
