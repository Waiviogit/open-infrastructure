import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisClientFactory } from '@opden-data-layer/clients';

import {
  RATE_LIMIT_COUNTER_TTL_SLACK_SEC,
  RATE_LIMIT_DAY_SEC,
  RATE_LIMIT_MINUTE_SEC,
  type LimitedTier,
  type TierLimits,
} from '../constants/rate-limit.constants';
import { redisKey } from '../constants/redis-keys';
import type { RateLimitSubject } from './caller-identity';
import {
  decideRateLimit,
  fixedWindow,
  type RateLimitDecision,
} from './rate-limit-decision';

export interface RateLimitUsage {
  minute: number;
  day: number;
}

function counterKeys(subject: RateLimitSubject, nowMs: number) {
  const minute = fixedWindow(nowMs, RATE_LIMIT_MINUTE_SEC);
  const day = fixedWindow(nowMs, RATE_LIMIT_DAY_SEC);
  return {
    minute,
    day,
    minuteKey: redisKey.rateLimitCounter(subject.kind, subject.id, 'm', minute.bucket),
    dayKey: redisKey.rateLimitCounter(subject.kind, subject.id, 'd', day.bucket),
  };
}

/**
 * Fixed-window counters in Redis (one per minute, one per day). Redis failures never
 * block a request: the decision is `null` and the request passes (an outage alert is
 * sent by the Redis client itself).
 */
@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisClientFactory,
  ) {}

  limitsFor(tier: LimitedTier): TierLimits {
    return this.config.getOrThrow<TierLimits>(`rateLimit.tiers.${tier}`);
  }

  async consume(
    subject: RateLimitSubject,
    limits: TierLimits,
    nowMs: number = Date.now(),
  ): Promise<RateLimitDecision | null> {
    const { minute, day, minuteKey, dayKey } = counterKeys(subject, nowMs);
    try {
      const client = this.redis.getClient();
      const [minuteCount, dayCount] = await Promise.all([
        client.incrWithTtl(minuteKey, RATE_LIMIT_MINUTE_SEC + RATE_LIMIT_COUNTER_TTL_SLACK_SEC),
        client.incrWithTtl(dayKey, RATE_LIMIT_DAY_SEC + RATE_LIMIT_COUNTER_TTL_SLACK_SEC),
      ]);
      return decideRateLimit(
        { count: minuteCount, limit: limits.perMinute, resetSec: minute.resetSec },
        { count: dayCount, limit: limits.perDay, resetSec: day.resetSec },
      );
    } catch (e) {
      this.logger.error(`Rate limit counters unavailable: ${(e as Error).message}`);
      return null;
    }
  }

  /** Current counts without consuming a request; `null` when Redis is unavailable. */
  async usage(subject: RateLimitSubject, nowMs: number = Date.now()): Promise<RateLimitUsage | null> {
    const { minuteKey, dayKey } = counterKeys(subject, nowMs);
    try {
      const client = this.redis.getClient();
      const [minute, day] = await Promise.all([client.get(minuteKey), client.get(dayKey)]);
      return { minute: Number(minute ?? 0), day: Number(day ?? 0) };
    } catch (e) {
      this.logger.error(`Rate limit counters unavailable: ${(e as Error).message}`);
      return null;
    }
  }
}
