import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  fixedWindow,
  RATE_LIMIT_DAY_SEC,
  RATE_LIMIT_MINUTE_SEC,
  type RateLimitMode,
} from '@opden-data-layer/clients';

import type { UploadCaller } from './upload-caller';
import { UploadRateLimiterService } from './upload-rate-limiter.service';

/** `GET /ipfs-gateway/upload/rate-limit/me`: the caller's upload limits and current usage. */
export interface UploadLimitsResponse {
  mode: RateLimitMode;
  /** `null` for the internal service key, which is not limited. */
  limits: { per_minute: number; per_day: number } | null;
  /** Uploads counted in the current minute and UTC day; `null` when not counted or unavailable. */
  usage: { minute: number; day: number } | null;
  /** Seconds until the current minute and UTC day windows reset. */
  reset: { minute_sec: number; day_sec: number };
}

/**
 * Reports the upload limits of an authenticated caller without counting an upload, so
 * agents and docs read the numbers instead of copying them.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Injectable()
export class UploadLimitsService {
  private readonly mode: RateLimitMode;

  constructor(
    config: ConfigService,
    private readonly limiter: UploadRateLimiterService,
  ) {
    this.mode = config.get<RateLimitMode>('rateLimit.mode', 'off');
  }

  async forCaller(
    caller: UploadCaller,
    nowMs: number = Date.now(),
  ): Promise<UploadLimitsResponse> {
    const reset = {
      minute_sec: fixedWindow(nowMs, RATE_LIMIT_MINUTE_SEC).resetSec,
      day_sec: fixedWindow(nowMs, RATE_LIMIT_DAY_SEC).resetSec,
    };
    if (caller.kind === 'internal') {
      return { mode: this.mode, limits: null, usage: null, reset };
    }
    const { perMinute, perDay } = this.limiter.uploadLimits;
    return {
      mode: this.mode,
      limits: { per_minute: perMinute, per_day: perDay },
      usage: await this.limiter.usage(caller.account, nowMs),
      reset,
    };
  }
}
