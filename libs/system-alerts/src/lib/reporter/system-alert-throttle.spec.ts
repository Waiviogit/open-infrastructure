import type { RedisClientFactory, RedisClientInterface } from '@opden-data-layer/clients';
import { SystemAlertThrottle } from './system-alert-throttle';

type RedisStub = Pick<RedisClientInterface, 'trySetNx' | 'incrWithTtl' | 'getDel'>;

function createRedisStub(): RedisStub & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    trySetNx: jest.fn(async (key: string, value: string) => {
      if (store.has(key)) return false;
      store.set(key, value);
      return true;
    }),
    incrWithTtl: jest.fn(async (key: string) => {
      const next = Number(store.get(key) ?? '0') + 1;
      store.set(key, String(next));
      return next;
    }),
    getDel: jest.fn(async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    }),
  };
}

function factoryOf(client: unknown): RedisClientFactory {
  return { getClient: () => client } as unknown as RedisClientFactory;
}

describe('SystemAlertThrottle', () => {
  it('sends the first occurrence and counts repeats inside the window', async () => {
    const redis = createRedisStub();
    const throttle = new SystemAlertThrottle(factoryOf(redis));

    expect(await throttle.admit('fp')).toEqual({ send: true, repeatCount: 0 });
    expect(await throttle.admit('fp')).toEqual({ send: false, repeatCount: 0 });
    expect(await throttle.admit('fp')).toEqual({ send: false, repeatCount: 0 });

    redis.store.delete('system-alerts:lock:throttle:fp');
    expect(await throttle.admit('fp')).toEqual({ send: true, repeatCount: 2 });
  });

  it('falls back to memory when Redis fails', async () => {
    const failing = {
      trySetNx: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    };
    const throttle = new SystemAlertThrottle(factoryOf(failing));

    expect(await throttle.admit('fp')).toEqual({ send: true, repeatCount: 0 });
    expect(await throttle.admit('fp')).toEqual({ send: false, repeatCount: 0 });
    expect(await throttle.admit('other')).toEqual({ send: true, repeatCount: 0 });
  });
});
