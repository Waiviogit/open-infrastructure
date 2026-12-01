import {
  HttpException,
  HttpStatus,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { RedisClientFactory } from '@opden-data-layer/clients';

import type { RateLimitMode, TierLimits } from '../constants/rate-limit.constants';
import { AccountTierResolver } from './account-tier-resolver.service';
import { ApiKeyInvalidError, type CallerIdentity } from './caller-identity';
import type { CallerIdentityService } from './caller-identity.service';
import { RateLimitGuard } from './rate-limit.guard';
import { RateLimiterService } from './rate-limiter.service';
import { SkipRateLimit } from './skip-rate-limit.decorator';

const LIMITS: Record<string, TierLimits> = {
  'rateLimit.tiers.standard': { perMinute: 3, perDay: 100 },
  'rateLimit.tiers.anon': { perMinute: 2, perDay: 100 },
};

class OpenController {
  handler(): string {
    return 'open';
  }
}

@SkipRateLimit()
class SkippedController {
  handler(): string {
    return 'skipped';
  }
}

function setup(mode: RateLimitMode, identify: () => Promise<CallerIdentity>) {
  const counters = new Map<string, number>();
  const redisClient = {
    incrWithTtl: jest.fn(async (key: string) => {
      const next = (counters.get(key) ?? 0) + 1;
      counters.set(key, next);
      return next;
    }),
  };
  const config = {
    get: (key: string, fallback?: unknown) => (key === 'rateLimit.mode' ? mode : fallback),
    getOrThrow: (key: string) => LIMITS[key],
  } as unknown as ConfigService;
  const identity = {
    identify: jest.fn(identify),
    anonymous: jest.fn((): CallerIdentity => ({ kind: 'anonymous', ipSubject: 'ip-hash' })),
  };
  const limiter = new RateLimiterService(config, {
    getClient: () => redisClient,
  } as unknown as RedisClientFactory);
  const guard = new RateLimitGuard(
    new Reflector(),
    config,
    identity as unknown as CallerIdentityService,
    new AccountTierResolver(),
    limiter,
  );
  return { guard, redisClient, identity };
}

function context(controller: new () => { handler(): string } = OpenController) {
  const headers: Record<string, string> = {};
  const res = {
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
  };
  const ctx = {
    getType: () => 'http',
    getHandler: () => controller.prototype.handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }), getResponse: () => res }),
  } as unknown as ExecutionContext;
  return { ctx, headers };
}

const ANON = async (): Promise<CallerIdentity> => ({ kind: 'anonymous', ipSubject: 'ip-hash' });
const ALICE = async (): Promise<CallerIdentity> => ({
  kind: 'account',
  account: 'alice',
  via: 'api-key',
  keyId: 'a1b2c3d4e5f6',
});

describe('RateLimitGuard', () => {
  it('passes everything without counting when mode is off', async () => {
    const { guard, redisClient, identity } = setup('off', ANON);

    await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    expect(identity.identify).not.toHaveBeenCalled();
    expect(redisClient.incrWithTtl).not.toHaveBeenCalled();
  });

  it('does not count routes marked with @SkipRateLimit', async () => {
    const { guard, redisClient } = setup('enforce', ANON);

    await expect(guard.canActivate(context(SkippedController).ctx)).resolves.toBe(true);
    expect(redisClient.incrWithTtl).not.toHaveBeenCalled();
  });

  it('never counts the internal key', async () => {
    const { guard, redisClient } = setup('enforce', async () => ({ kind: 'internal' }));

    await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    expect(redisClient.incrWithTtl).not.toHaveBeenCalled();
  });

  it('sets RateLimit headers and answers 429 with Retry-After over the limit', async () => {
    const { guard } = setup('enforce', ANON);

    const first = context();
    await guard.canActivate(first.ctx);
    expect(first.headers).toMatchObject({ 'RateLimit-Limit': '2', 'RateLimit-Remaining': '1' });

    await guard.canActivate(context().ctx);
    const third = context();
    const error = await guard.canActivate(third.ctx).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect((error as HttpException).getResponse()).toMatchObject({ code: 'RATE_LIMIT_EXCEEDED' });
    expect(third.headers['Retry-After']).toBeDefined();
  });

  it('applies the standard tier to an account', async () => {
    const { guard } = setup('enforce', ALICE);

    for (let i = 0; i < 3; i += 1) {
      await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    }
    await expect(guard.canActivate(context().ctx)).rejects.toBeInstanceOf(HttpException);
  });

  it('only logs over the limit in observe mode', async () => {
    const { guard } = setup('observe', ANON);

    for (let i = 0; i < 5; i += 1) {
      await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    }
  });

  it('answers 401 with a code for an invalid API key in enforce mode', async () => {
    const { guard } = setup('enforce', async () => {
      throw new ApiKeyInvalidError();
    });

    const error = await guard.canActivate(context().ctx).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UnauthorizedException);
    expect((error as UnauthorizedException).getResponse()).toMatchObject({
      code: 'API_KEY_INVALID',
    });
  });

  it('counts an invalid API key as anonymous in observe mode', async () => {
    const { guard, identity } = setup('observe', async () => {
      throw new ApiKeyInvalidError();
    });

    await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
    expect(identity.anonymous).toHaveBeenCalled();
  });

  it('lets the request through when Redis fails', async () => {
    const { guard, redisClient } = setup('enforce', ANON);
    redisClient.incrWithTtl.mockRejectedValue(new Error('redis down'));

    await expect(guard.canActivate(context().ctx)).resolves.toBe(true);
  });
});
