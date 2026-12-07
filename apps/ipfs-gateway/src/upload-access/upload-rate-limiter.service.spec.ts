import type { ConfigService } from '@nestjs/config';
import type { RedisClientFactory } from '@opden-data-layer/clients';

import { UploadRateLimiterService } from './upload-rate-limiter.service';

const NOW_MS = Date.UTC(2026, 11, 7, 10, 0, 50);

function setup() {
  const counts = new Map<string, number>();
  const client = {
    incrWithTtl: jest.fn(async (key: string) => {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next;
    }),
    get: jest.fn(async (key: string) => {
      const count = counts.get(key);
      return count === undefined ? null : String(count);
    }),
  };
  const config = {
    getOrThrow: () => ({ perMinute: 5, perDay: 100 }),
  } as unknown as ConfigService;
  const limiter = new UploadRateLimiterService(config, {
    getClient: () => client,
  } as unknown as RedisClientFactory);
  return { limiter, client };
}

describe('UploadRateLimiterService', () => {
  it('allows 5 uploads a minute, then reports the minute limit', async () => {
    const { limiter } = setup();

    for (let i = 0; i < 5; i += 1) {
      expect((await limiter.consume('alice', NOW_MS))?.allowed).toBe(true);
    }
    const sixth = await limiter.consume('alice', NOW_MS);

    expect(sixth).toMatchObject({
      allowed: false,
      exceeded: 'minute',
      resetSec: 10,
    });
  });

  it('counts per account in per-minute and per-day keys with TTLs', async () => {
    const { limiter, client } = setup();

    await limiter.consume('alice', NOW_MS);

    expect(client.incrWithTtl).toHaveBeenCalledWith(
      expect.stringMatching(/^ipfs-gateway:cache:upload-rate:alice:m:\d+$/),
      120,
    );
    expect(client.incrWithTtl).toHaveBeenCalledWith(
      expect.stringMatching(/^ipfs-gateway:cache:upload-rate:alice:d:\d+$/),
      86_460,
    );
    expect((await limiter.consume('bob', NOW_MS))?.remaining).toBe(4);
  });

  it('reads usage without counting an upload', async () => {
    const { limiter, client } = setup();
    await limiter.consume('alice', NOW_MS);
    await limiter.consume('alice', NOW_MS);

    await expect(limiter.usage('alice', NOW_MS)).resolves.toEqual({
      minute: 2,
      day: 2,
    });
    await expect(limiter.usage('bob', NOW_MS)).resolves.toEqual({
      minute: 0,
      day: 0,
    });
    expect(client.incrWithTtl).toHaveBeenCalledTimes(4);
  });

  it('returns null usage when Redis fails', async () => {
    const { limiter, client } = setup();
    client.get.mockRejectedValue(new Error('redis down'));

    await expect(limiter.usage('alice', NOW_MS)).resolves.toBeNull();
  });

  it('returns null when Redis fails', async () => {
    const { limiter, client } = setup();
    client.incrWithTtl.mockRejectedValue(new Error('redis down'));

    await expect(limiter.consume('alice', NOW_MS)).resolves.toBeNull();
  });
});
