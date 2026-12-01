import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';

import {
  RATE_LIMIT_ERROR_CODES,
  type RateLimitMode,
} from '../constants/rate-limit.constants';
import { AccountTierResolver } from './account-tier-resolver.service';
import {
  ApiKeyInvalidError,
  rateLimitSubjectOf,
  type CallerIdentity,
  type CountedIdentity,
} from './caller-identity';
import { CallerIdentityService } from './caller-identity.service';
import type { RateLimitDecision } from './rate-limit-decision';
import { RateLimiterService } from './rate-limiter.service';
import { SKIP_RATE_LIMIT_KEY } from './skip-rate-limit.decorator';

const IP_SUBJECT_LOG_CHARS = 12;

function subjectLabel(identity: CountedIdentity): string {
  return identity.kind === 'account'
    ? `account ${identity.account} (${identity.via})`
    : `ip ${identity.ipSubject.slice(0, IP_SUBJECT_LOG_CHARS)}`;
}

function setRateLimitHeaders(res: Response, decision: RateLimitDecision): void {
  res.setHeader('RateLimit-Limit', String(decision.limit));
  res.setHeader('RateLimit-Remaining', String(decision.remaining));
  res.setHeader('RateLimit-Reset', String(decision.resetSec));
}

/**
 * Global request rate limit (registered as `APP_GUARD`). `RATE_LIMIT_MODE`:
 * `off` passes everything, `observe` counts and logs, `enforce` answers 429 / 401.
 * @see docs/spec/rate-limiting.md
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly logger = new Logger(RateLimitGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService,
    private readonly identity: CallerIdentityService,
    private readonly tiers: AccountTierResolver,
    private readonly limiter: RateLimiterService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }
    const mode = this.config.get<RateLimitMode>('rateLimit.mode', 'off');
    if (mode === 'off' || this.isSkipped(context)) {
      return true;
    }
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();

    const caller = await this.identify(req, mode);
    if (caller.kind === 'internal') {
      return true;
    }
    const tier = await this.tiers.tierFor(caller);
    const decision = await this.limiter.consume(
      rateLimitSubjectOf(caller),
      this.limiter.limitsFor(tier),
    );
    if (!decision) {
      return true;
    }
    setRateLimitHeaders(res, decision);
    if (decision.allowed) {
      return true;
    }
    const code =
      decision.exceeded === 'day' ? RATE_LIMIT_ERROR_CODES.day : RATE_LIMIT_ERROR_CODES.minute;
    if (mode === 'observe') {
      if (decision.firstOverflow) {
        this.logger.warn(`Over ${tier} limit (${code}), not blocked: ${subjectLabel(caller)}`);
      }
      return true;
    }
    res.setHeader('Retry-After', String(decision.resetSec));
    throw new HttpException(
      {
        message:
          decision.exceeded === 'day' ? 'Daily request quota exceeded' : 'Too many requests',
        code,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private isSkipped(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(SKIP_RATE_LIMIT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    );
  }

  private async identify(req: Request, mode: RateLimitMode): Promise<CallerIdentity> {
    try {
      return await this.identity.identify(req);
    } catch (e) {
      if (!(e instanceof ApiKeyInvalidError)) {
        throw e;
      }
      if (mode === 'enforce') {
        throw new UnauthorizedException({
          message: 'Invalid API key',
          code: RATE_LIMIT_ERROR_CODES.invalidKey,
        });
      }
      this.logger.warn('Invalid API key, counted as anonymous (observe mode)');
      return this.identity.anonymous(req);
    }
  }
}
