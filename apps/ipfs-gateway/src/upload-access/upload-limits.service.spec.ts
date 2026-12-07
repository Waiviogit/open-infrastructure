import type { ConfigService } from '@nestjs/config';
import type { RateLimitMode } from '@opden-data-layer/clients';

import { UploadLimitsService } from './upload-limits.service';
import type { UploadRateLimiterService } from './upload-rate-limiter.service';

/** 2026-12-07 10:00:50 UTC: 10 s left in the minute, 50 350 s left in the day. */
const NOW_MS = Date.UTC(2026, 11, 7, 10, 0, 50);

function setup(
  mode: RateLimitMode = 'enforce',
  usage: unknown = { minute: 2, day: 17 },
) {
  const usageFn = jest.fn().mockResolvedValue(usage);
  const consume = jest.fn();
  const limiter = {
    uploadLimits: { perMinute: 5, perDay: 100 },
    usage: usageFn,
    consume,
  } as unknown as UploadRateLimiterService;
  const config = { get: () => mode } as unknown as ConfigService;
  return {
    service: new UploadLimitsService(config, limiter),
    usageFn,
    consume,
  };
}

describe('UploadLimitsService', () => {
  it("reports an account's limits, usage and resets without counting an upload", async () => {
    const { service, usageFn, consume } = setup();

    await expect(
      service.forCaller(
        { kind: 'account', account: 'alice', via: 'api-key' },
        NOW_MS,
      ),
    ).resolves.toEqual({
      mode: 'enforce',
      limits: { per_minute: 5, per_day: 100 },
      usage: { minute: 2, day: 17 },
      reset: { minute_sec: 10, day_sec: 50_350 },
    });
    expect(usageFn).toHaveBeenCalledWith('alice', NOW_MS);
    expect(consume).not.toHaveBeenCalled();
  });

  it('reports no limits for the internal key', async () => {
    const { service, usageFn } = setup();

    const status = await service.forCaller({ kind: 'internal' }, NOW_MS);

    expect(status).toMatchObject({ limits: null, usage: null });
    expect(usageFn).not.toHaveBeenCalled();
  });

  it('keeps the limits when counters are unavailable', async () => {
    const { service } = setup('observe', null);

    await expect(
      service.forCaller(
        { kind: 'account', account: 'alice', via: 'jwt' },
        NOW_MS,
      ),
    ).resolves.toMatchObject({
      mode: 'observe',
      limits: { per_minute: 5, per_day: 100 },
      usage: null,
    });
  });
});
