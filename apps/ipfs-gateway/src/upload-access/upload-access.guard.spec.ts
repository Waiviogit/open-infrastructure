import {
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type {
  RateLimitDecision,
  RateLimitMode,
} from '@opden-data-layer/clients';

import { UploadAccessGuard } from './upload-access.guard';
import {
  ApiKeyCheckUnavailableError,
  ApiKeyInvalidError,
  type UploadCaller,
} from './upload-caller';
import { UploadCallerGuard } from './upload-caller.guard';
import type { UploadCallerService } from './upload-caller.service';
import type { UploadRateLimiterService } from './upload-rate-limiter.service';

const ALICE: UploadCaller = { kind: 'account', account: 'alice', via: 'jwt' };

function decision(
  overrides: Partial<RateLimitDecision> = {},
): RateLimitDecision {
  return {
    allowed: true,
    exceeded: null,
    firstOverflow: false,
    limit: 5,
    remaining: 4,
    resetSec: 30,
    ...overrides,
  };
}

const OVER_MINUTE = decision({
  allowed: false,
  exceeded: 'minute',
  firstOverflow: true,
  remaining: 0,
  resetSec: 12,
});

function setup(
  mode: RateLimitMode,
  identify: () => Promise<UploadCaller | null>,
  consumed: RateLimitDecision | null = decision(),
) {
  const config = { get: () => mode } as unknown as ConfigService;
  const consume = jest.fn().mockResolvedValue(consumed);
  const guard = new UploadAccessGuard(
    config,
    new UploadCallerGuard({
      identify: jest.fn(identify),
    } as unknown as UploadCallerService),
    { consume } as unknown as UploadRateLimiterService,
  );
  const headers: Record<string, string> = {};
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ headers: {} }),
      getResponse: () => ({
        setHeader: (name: string, value: string) => {
          headers[name] = value;
        },
      }),
    }),
  } as unknown as ExecutionContext;
  return { guard, context, consume, headers };
}

async function rejection(promise: Promise<unknown>): Promise<HttpException> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (e: unknown) => e as HttpException,
  );
}

describe('UploadAccessGuard', () => {
  it('authenticates even when counting is off', async () => {
    const { guard, context, consume } = setup('off', async () => null);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(consume).not.toHaveBeenCalled();
  });

  it('does not count in off mode', async () => {
    const { guard, context, consume } = setup('off', async () => ALICE);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(consume).not.toHaveBeenCalled();
  });

  it('never counts the internal caller', async () => {
    const { guard, context, consume, headers } = setup('enforce', async () => ({
      kind: 'internal',
    }));

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(consume).not.toHaveBeenCalled();
    expect(headers).toEqual({});
  });

  it('maps an invalid API key to 401 API_KEY_INVALID', async () => {
    const { guard, context } = setup('enforce', async () => {
      throw new ApiKeyInvalidError();
    });

    const error = await rejection(guard.canActivate(context));
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: 'API_KEY_INVALID' }),
    );
  });

  it('maps an unverifiable API key to 503 API_KEY_CHECK_UNAVAILABLE', async () => {
    const { guard, context } = setup('enforce', async () => {
      throw new ApiKeyCheckUnavailableError('down');
    });

    const error = await rejection(guard.canActivate(context));
    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: 'API_KEY_CHECK_UNAVAILABLE' }),
    );
  });

  it('counts the account and sends RateLimit headers', async () => {
    const { guard, context, consume, headers } = setup(
      'enforce',
      async () => ALICE,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(consume).toHaveBeenCalledWith('alice');
    expect(headers).toEqual({
      'RateLimit-Limit': '5',
      'RateLimit-Remaining': '4',
      'RateLimit-Reset': '30',
    });
  });

  it('answers 429 RATE_LIMIT_EXCEEDED with Retry-After over the minute limit', async () => {
    const { guard, context, headers } = setup(
      'enforce',
      async () => ALICE,
      OVER_MINUTE,
    );

    const error = await rejection(guard.canActivate(context));
    expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: 'RATE_LIMIT_EXCEEDED' }),
    );
    expect(headers['Retry-After']).toBe('12');
  });

  it('answers 429 QUOTA_EXCEEDED over the daily quota', async () => {
    const overDay = decision({
      allowed: false,
      exceeded: 'day',
      remaining: 0,
      limit: 100,
    });
    const { guard, context } = setup('enforce', async () => ALICE, overDay);

    const error = await rejection(guard.canActivate(context));
    expect(error.getResponse()).toEqual(
      expect.objectContaining({ code: 'QUOTA_EXCEEDED' }),
    );
  });

  it('only counts and sends headers in observe mode', async () => {
    const { guard, context, headers } = setup(
      'observe',
      async () => ALICE,
      OVER_MINUTE,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(headers['RateLimit-Remaining']).toBe('0');
    expect(headers['Retry-After']).toBeUndefined();
  });

  it('lets the upload through when the counters are unavailable', async () => {
    const { guard, context, headers } = setup(
      'enforce',
      async () => ALICE,
      null,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(headers).toEqual({});
  });
});
