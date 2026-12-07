import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  RATE_LIMIT_ERROR_CODES,
  setRateLimitHeaders,
  type RateLimitMode,
} from '@opden-data-layer/clients';
import type { Request, Response } from 'express';

import { UploadCallerGuard } from './upload-caller.guard';
import { UploadRateLimiterService } from './upload-rate-limiter.service';

/**
 * Authenticates an upload (`UploadCallerGuard`: internal key, API key or access JWT;
 * always on) and counts it against the account's upload limit. `UPLOAD_RATE_LIMIT_MODE`: `off` does not count,
 * `observe` counts and logs, `enforce` answers 429.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Injectable()
export class UploadAccessGuard implements CanActivate {
  private readonly logger = new Logger(UploadAccessGuard.name);
  private readonly mode: RateLimitMode;

  constructor(
    config: ConfigService,
    private readonly callers: UploadCallerGuard,
    private readonly limiter: UploadRateLimiterService,
  ) {
    this.mode = config.get<RateLimitMode>('rateLimit.mode', 'off');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const caller = await this.callers.authenticate(http.getRequest<Request>());
    if (caller.kind === 'internal' || this.mode === 'off') {
      return true;
    }
    const decision = await this.limiter.consume(caller.account);
    if (!decision) {
      return true;
    }
    const res = http.getResponse<Response>();
    setRateLimitHeaders(res, decision);
    if (decision.allowed) {
      return true;
    }
    const code =
      decision.exceeded === 'day'
        ? RATE_LIMIT_ERROR_CODES.day
        : RATE_LIMIT_ERROR_CODES.minute;
    if (this.mode === 'observe') {
      if (decision.firstOverflow) {
        this.logger.warn(
          `Over upload limit (${code}), not blocked: account ${caller.account} (${caller.via})`,
        );
      }
      return true;
    }
    res.setHeader('Retry-After', String(decision.resetSec));
    throw new HttpException(
      {
        message:
          decision.exceeded === 'day'
            ? 'Daily upload quota exceeded'
            : 'Too many uploads',
        code,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
