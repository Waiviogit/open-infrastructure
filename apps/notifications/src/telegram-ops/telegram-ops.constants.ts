import { buildRedisKey } from '@opden-data-layer/core';

const APP = 'notifications';

export const telegramOpsPollerLockKey = (): string =>
  buildRedisKey(APP, 'lock', 'telegram-ops-poller');

export const TELEGRAM_OPS_POLLER_LOCK_TTL_SEC = 60;

export const TELEGRAM_OPS_POLLER_LOCK_VALUE_PREFIX = 'ops-poller:';

export const TELEGRAM_OPS_PER_CHAT_MIN_INTERVAL_MS = 1100;

export const telegramOpsSentDedupKey = (
  streamId: string,
  chatId: string,
): string =>
  buildRedisKey(APP, 'cache', 'telegram-ops', 'sent', streamId, chatId);

export const TELEGRAM_OPS_SENT_DEDUP_TTL_SEC = 3600;

/** Pending (unacked) ops alerts idle this long are re-claimed and retried. */
export const TELEGRAM_OPS_PENDING_MIN_IDLE_MS = 30_000;

/** How often the ops sender looks for pending alerts to retry. */
export const TELEGRAM_OPS_RECLAIM_INTERVAL_MS = 30_000;

export const TELEGRAM_OPS_STREAM_BATCH_SIZE = 5;

export const TELEGRAM_OPS_READ_BLOCK_MS = 2000;

export const TELEGRAM_OPS_POLL_ERROR_BACKOFF_MS = 1000;
