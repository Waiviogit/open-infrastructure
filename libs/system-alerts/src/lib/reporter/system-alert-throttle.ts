import { Injectable, Logger } from '@nestjs/common';
import { RedisClientFactory } from '@opden-data-layer/clients';
import {
  SYSTEM_ALERT_MEMORY_THROTTLE_MAX_ENTRIES,
  SYSTEM_ALERT_REPEAT_TTL_SEC,
  SYSTEM_ALERT_THROTTLE_SEC,
  systemAlertRedisKey,
} from './system-alerts.constants';

export interface ThrottleDecision {
  readonly send: boolean;
  /** Occurrences suppressed since the previous delivered alert. */
  readonly repeatCount: number;
}

interface MemoryEntry {
  untilMs: number;
  suppressed: number;
}

/**
 * First occurrence of a fingerprint is sent; repeats inside the window are
 * counted in Redis and reported with the next delivered alert. Falls back to an
 * in-process map when Redis is unreachable (the same outage we may be reporting).
 */
@Injectable()
export class SystemAlertThrottle {
  private readonly logger = new Logger(SystemAlertThrottle.name);
  private readonly memory = new Map<string, MemoryEntry>();

  constructor(private readonly redisFactory: RedisClientFactory) {}

  async admit(fingerprint: string): Promise<ThrottleDecision> {
    try {
      return await this.admitInRedis(fingerprint);
    } catch (e) {
      this.logger.warn(
        `Alert throttle falls back to memory: ${(e as Error).message}`,
      );
      return this.admitInMemory(fingerprint);
    }
  }

  private async admitInRedis(fingerprint: string): Promise<ThrottleDecision> {
    const redis = this.redisFactory.getClient();
    const first = await redis.trySetNx(
      systemAlertRedisKey.throttle(fingerprint),
      '1',
      SYSTEM_ALERT_THROTTLE_SEC,
    );
    const repeatKey = systemAlertRedisKey.repeatCount(fingerprint);
    if (!first) {
      await redis.incrWithTtl(repeatKey, SYSTEM_ALERT_REPEAT_TTL_SEC);
      return { send: false, repeatCount: 0 };
    }
    const suppressed = await redis.getDel(repeatKey);
    return { send: true, repeatCount: suppressed ? Number(suppressed) : 0 };
  }

  private admitInMemory(fingerprint: string): ThrottleDecision {
    const now = Date.now();
    const entry = this.memory.get(fingerprint);
    if (entry && entry.untilMs > now) {
      entry.suppressed += 1;
      return { send: false, repeatCount: 0 };
    }
    this.pruneMemory(now);
    this.memory.set(fingerprint, {
      untilMs: now + SYSTEM_ALERT_THROTTLE_SEC * 1000,
      suppressed: 0,
    });
    return { send: true, repeatCount: entry?.suppressed ?? 0 };
  }

  private pruneMemory(now: number): void {
    if (this.memory.size < SYSTEM_ALERT_MEMORY_THROTTLE_MAX_ENTRIES) {
      return;
    }
    for (const [key, entry] of this.memory) {
      if (entry.untilMs <= now) {
        this.memory.delete(key);
      }
    }
    if (this.memory.size >= SYSTEM_ALERT_MEMORY_THROTTLE_MAX_ENTRIES) {
      this.memory.clear();
    }
  }
}
