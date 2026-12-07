import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  decideRateLimit,
  fixedWindow,
  RATE_LIMIT_COUNTER_TTL_SLACK_SEC,
  RATE_LIMIT_DAY_SEC,
  RATE_LIMIT_MINUTE_SEC,
  RedisClientFactory,
  type RateLimitDecision,
  type TierLimits,
} from '@opden-data-layer/clients';

import { redisKey } from '../constants/redis-keys';

/** Uploads counted in the current minute and UTC day. */
export interface UploadUsage {
  minute: number;
  day: number;
}

/**
 * Fixed-window upload counters per account in Redis (one per minute, one per UTC day).
 * A Redis failure never blocks an upload: the decision is `null` and the upload passes
 * (the Redis client reports outages itself).
 */
@Injectable()
export class UploadRateLimiterService {
  private readonly logger = new Logger(UploadRateLimiterService.name);
  private readonly limits: TierLimits;

  constructor(
    config: ConfigService,
    private readonly redis: RedisClientFactory,
  ) {
    this.limits = config.getOrThrow<TierLimits>('rateLimit.uploads');
  }

  /** Configured per-account limits. */
  get uploadLimits(): TierLimits {
    return this.limits;
  }

  async consume(
    account: string,
    nowMs: number = Date.now(),
  ): Promise<RateLimitDecision | null> {
    const minute = fixedWindow(nowMs, RATE_LIMIT_MINUTE_SEC);
    const day = fixedWindow(nowMs, RATE_LIMIT_DAY_SEC);
    try {
      const client = this.redis.getClient();
      const [minuteCount, dayCount] = await Promise.all([
        client.incrWithTtl(
          redisKey.uploadCounter(account, 'm', minute.bucket),
          RATE_LIMIT_MINUTE_SEC + RATE_LIMIT_COUNTER_TTL_SLACK_SEC,
        ),
        client.incrWithTtl(
          redisKey.uploadCounter(account, 'd', day.bucket),
          RATE_LIMIT_DAY_SEC + RATE_LIMIT_COUNTER_TTL_SLACK_SEC,
        ),
      ]);
      return decideRateLimit(
        {
          count: minuteCount,
          limit: this.limits.perMinute,
          resetSec: minute.resetSec,
        },
        { count: dayCount, limit: this.limits.perDay, resetSec: day.resetSec },
      );
    } catch (e) {
      this.logger.error(
        `Upload rate counters unavailable: ${(e as Error).message}`,
      );
      return null;
    }
  }

  /** Current counts without counting an upload; `null` when Redis is unavailable. */
  async usage(
    account: string,
    nowMs: number = Date.now(),
  ): Promise<UploadUsage | null> {
    const minute = fixedWindow(nowMs, RATE_LIMIT_MINUTE_SEC);
    const day = fixedWindow(nowMs, RATE_LIMIT_DAY_SEC);
    try {
      const client = this.redis.getClient();
      const [minuteCount, dayCount] = await Promise.all([
        client.get(redisKey.uploadCounter(account, 'm', minute.bucket)),
        client.get(redisKey.uploadCounter(account, 'd', day.bucket)),
      ]);
      return { minute: Number(minuteCount ?? 0), day: Number(dayCount ?? 0) };
    } catch (e) {
      this.logger.error(
        `Upload rate counters unavailable: ${(e as Error).message}`,
      );
      return null;
    }
  }
}
