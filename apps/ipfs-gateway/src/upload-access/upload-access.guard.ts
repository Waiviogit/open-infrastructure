import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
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

import { API_KEY_CHECK_UNAVAILABLE_CODE } from '../constants/upload-rate-limit.constants';
import {
  ApiKeyCheckUnavailableError,
  ApiKeyInvalidError,
  type UploadCaller,
} from './upload-caller';
import { UploadCallerService } from './upload-caller.service';
import { UploadRateLimiterService } from './upload-rate-limiter.service';

/**
 * Authenticates an upload (internal key, API key or access JWT; always on) and counts
 * it against the account's upload limit. `UPLOAD_RATE_LIMIT_MODE`: `off` does not count,
 * `observe` counts and logs, `enforce` answers 429.
 * @see docs/apps/ipfs-gateway/spec/upload-rate-limit.md
 */
@Injectable()
export class UploadAccessGuard implements CanActivate {
  private readonly logger = new Logger(UploadAccessGuard.name);
  private readonly mode: RateLimitMode;

  constructor(
    config: ConfigService,
    private readonly callers: UploadCallerService,
    private readonly limiter: UploadRateLimiterService,
  ) {
    this.mode = config.get<RateLimitMode>('rateLimit.mode', 'off');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const caller = await this.identify(http.getRequest<Request>());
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

  private async identify(req: Request): Promise<UploadCaller> {
    let caller: UploadCaller | null;
    try {
      caller = await this.callers.identify(req);
    } catch (e) {
      if (e instanceof ApiKeyInvalidError) {
        throw new UnauthorizedException({
          message: 'Invalid API key',
          code: RATE_LIMIT_ERROR_CODES.invalidKey,
        });
      }
      if (e instanceof ApiKeyCheckUnavailableError) {
        throw new ServiceUnavailableException({
          message: 'API key cannot be checked right now',
          code: API_KEY_CHECK_UNAVAILABLE_CODE,
        });
      }
      throw e;
    }
    if (!caller) {
      throw new UnauthorizedException();
    }
    return caller;
  }
}
