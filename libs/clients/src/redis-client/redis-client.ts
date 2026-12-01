import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis, { ChainableCommander } from 'ioredis';
import {
  RedisClientInterface,
  RedisClientFactoryInterface,
  RedisConnectionRestoredListener,
  RedisPipelineInterface,
  RedisStreamEntry,
} from './interface';
import { parseRedisUri } from './parse-redis-uri';
import { REDIS_MODULE_OPTIONS } from './redis-client.options';
import type { RedisModuleOptions } from './redis-client.options';
import { toStreamEntries } from './stream-entries';

type NativePipeline = ChainableCommander;

class RedisPipelineWrapper implements RedisPipelineInterface {
  constructor(private readonly pipeline: NativePipeline) {}

  hSet(key: string, field: string, value: string | number): this {
    this.pipeline.hset(key, field, value);
    return this;
  }

  hIncrBy(key: string, field: string, increment: number): this {
    this.pipeline.hincrby(key, field, increment);
    return this;
  }

  expire(key: string, ttlSeconds: number): this {
    this.pipeline.expire(key, ttlSeconds);
    return this;
  }

  lPush(key: string, ...values: string[]): this {
    this.pipeline.lpush(key, ...values);
    return this;
  }

  lTrim(key: string, start: number, stop: number): this {
    this.pipeline.ltrim(key, start, stop);
    return this;
  }

  xAdd(
    stream: string,
    fields: Record<string, string>,
    options?: { maxLen?: number },
  ): this {
    const flat: string[] = [];
    for (const [k, v] of Object.entries(fields)) {
      flat.push(k, v);
    }
    if (options?.maxLen !== undefined) {
      this.pipeline.xadd(stream, 'MAXLEN', '~', options.maxLen, '*', ...flat);
      return this;
    }
    this.pipeline.xadd(stream, '*', ...flat);
    return this;
  }

  async exec(): Promise<void> {
    await this.pipeline.exec();
  }
}

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

class RedisClientWrapper implements RedisClientInterface {
  constructor(private readonly client: Redis) {}

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (ttl) {
      await this.client.set(key, value, 'EX', ttl);
    } else {
      await this.client.set(key, value);
    }
  }

  async trySetNx(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean> {
    const r = await this.client.set(
      key,
      value,
      'EX',
      ttlSeconds,
      'NX',
    );
    return r === 'OK';
  }

  async releaseLockIfValue(
    key: string,
    expectedValue: string,
  ): Promise<boolean> {
    const n = (await this.client.eval(
      RELEASE_LOCK_LUA,
      1,
      key,
      expectedValue,
    )) as number;
    return n === 1;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async incrWithTtl(key: string, ttlSeconds: number): Promise<number> {
    const results = await this.client
      .multi()
      .incr(key)
      .expire(key, ttlSeconds)
      .exec();
    const incrResult = results?.[0];
    if (!incrResult || incrResult[0]) {
      throw incrResult?.[0] ?? new Error(`INCR ${key} returned no result`);
    }
    return Number(incrResult[1]);
  }

  async getDel(key: string): Promise<string | null> {
    return this.client.getdel(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }

  async hGet(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  async hSet(
    key: string,
    field: string,
    value: string | number,
  ): Promise<void> {
    await this.client.hset(key, field, value);
  }

  async hGetAll(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  async hIncrBy(key: string, field: string, increment: number): Promise<void> {
    await this.client.hincrby(key, field, increment);
  }

  async expire(key: string, ttlSeconds: number): Promise<void> {
    await this.client.expire(key, ttlSeconds);
  }

  async zIncrBy(
    key: string,
    increment: number,
    member: string,
  ): Promise<number> {
    return Number(await this.client.zincrby(key, increment, member));
  }

  async zAdd(key: string, score: number, member: string): Promise<void> {
    await this.client.zadd(key, score, member);
  }

  async zRangeByScore(
    key: string,
    min: number | string,
    max: number | string,
    limitOffset?: number,
    limitCount?: number,
  ): Promise<string[]> {
    if (limitOffset !== undefined && limitCount !== undefined) {
      return this.client.zrangebyscore(
        key,
        min,
        max,
        'LIMIT',
        limitOffset,
        limitCount,
      );
    }
    return this.client.zrangebyscore(key, min, max);
  }

  async zRevRange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.zrevrange(key, start, stop);
  }

  async zRem(key: string, member: string): Promise<void> {
    await this.client.zrem(key, member);
  }

  pipeline(): RedisPipelineInterface {
    return new RedisPipelineWrapper(this.client.pipeline());
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.client.publish(channel, message);
  }

  async xAdd(
    stream: string,
    fields: Record<string, string>,
    options?: { maxLen?: number },
  ): Promise<string> {
    const flat: string[] = [];
    for (const [k, v] of Object.entries(fields)) {
      flat.push(k, v);
    }
    const id =
      options?.maxLen !== undefined
        ? await this.client.xadd(
            stream,
            'MAXLEN',
            '~',
            options.maxLen,
            '*',
            ...flat,
          )
        : await this.client.xadd(stream, '*', ...flat);
    if (id === null) {
      throw new Error(`Redis XADD returned null for stream ${stream}`);
    }
    return id;
  }

  async xGroupCreate(
    stream: string,
    group: string,
    id: string,
    mkstream = false,
  ): Promise<void> {
    try {
      if (mkstream) {
        await this.client.xgroup('CREATE', stream, group, id, 'MKSTREAM');
      } else {
        await this.client.xgroup('CREATE', stream, group, id);
      }
    } catch (err) {
      const msg = (err as Error).message ?? '';
      if (!msg.includes('BUSYGROUP')) {
        throw err;
      }
    }
  }

  async xReadGroup(
    group: string,
    consumer: string,
    streams: { key: string; id: string }[],
    options?: { count?: number; blockMs?: number },
  ): Promise<RedisStreamEntry[]> {
    const keys = streams.map((s) => s.key);
    const ids = streams.map((s) => s.id);
    const args: (string | number)[] = ['GROUP', group, consumer];
    if (options?.count !== undefined) {
      args.push('COUNT', options.count);
    }
    if (options?.blockMs !== undefined) {
      args.push('BLOCK', options.blockMs);
    }
    args.push('STREAMS', ...keys, ...ids);

    const raw: unknown = await this.client.call('XREADGROUP', ...args);
    if (!Array.isArray(raw)) {
      return [];
    }

    const out: RedisStreamEntry[] = [];
    for (const stream of raw) {
      if (Array.isArray(stream)) {
        out.push(...toStreamEntries(stream[1]));
      }
    }
    return out;
  }

  async xAutoClaim(
    stream: string,
    group: string,
    consumer: string,
    minIdleMs: number,
    start: string,
    count?: number,
  ): Promise<{ nextStart: string; entries: RedisStreamEntry[] }> {
    const args: (string | number)[] = [
      stream,
      group,
      consumer,
      minIdleMs,
      start,
    ];
    if (count !== undefined) {
      args.push('COUNT', count);
    }

    const raw: unknown = await this.client.call('XAUTOCLAIM', ...args);
    if (!Array.isArray(raw)) {
      return { nextStart: start, entries: [] };
    }

    const nextStart = typeof raw[0] === 'string' ? raw[0] : start;
    return { nextStart, entries: toStreamEntries(raw[1]) };
  }

  async xPending(
    stream: string,
    group: string,
    start = '-',
    end = '+',
    count = 100,
  ): Promise<
    Array<{
      id: string;
      consumer: string;
      idleMs: number;
      deliveries: number;
    }>
  > {
    const raw = (await this.client.call(
      'XPENDING',
      stream,
      group,
      start,
      end,
      count,
    )) as null | [string, string, number, number][];

    if (!raw || raw.length === 0) {
      return [];
    }

    return raw.map(([id, consumer, idleMs, deliveries]) => ({
      id,
      consumer,
      idleMs: Number(idleMs),
      deliveries: Number(deliveries),
    }));
  }

  async xClaim(
    stream: string,
    group: string,
    consumer: string,
    minIdleMs: number,
    ...ids: string[]
  ): Promise<RedisStreamEntry[]> {
    if (ids.length === 0) {
      return [];
    }

    const raw: unknown = await this.client.call(
      'XCLAIM',
      stream,
      group,
      consumer,
      minIdleMs,
      ...ids,
    );
    return toStreamEntries(raw);
  }

  async xAck(stream: string, group: string, ...ids: string[]): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }
    return this.client.xack(stream, group, ...ids);
  }

  async lRange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.lrange(key, start, stop);
  }
}

@Injectable()
export class RedisClientFactory
  implements RedisClientFactoryInterface, OnModuleDestroy
{
  private readonly logger = new Logger(RedisClientFactory.name);
  private readonly clients = new Map<number, RedisClientWrapper>();
  private readonly redisUri: string;
  private readonly restoredListeners: RedisConnectionRestoredListener[] = [];

  constructor(@Inject(REDIS_MODULE_OPTIONS) options: RedisModuleOptions) {
    this.redisUri = options.uri;
  }

  getClient(db = 0): RedisClientInterface {
    if (this.clients.has(db)) {
      return this.clients.get(db)!;
    }

    const client = new Redis({
      ...parseRedisUri(this.redisUri),
      db,
      retryStrategy: (times) => Math.min(times * 50, 2000),
      maxRetriesPerRequest: 3,
    });

    let downSinceMs: number | null = null;
    let lastError = '';

    client.on('error', (err) => {
      this.logger.error(`Redis db:${db} error: ${err.message}`);
      downSinceMs ??= Date.now();
      lastError = err.message;
    });

    client.on('connect', () => {
      this.logger.log(`Redis db:${db} connected`);
    });

    client.on('ready', () => {
      if (downSinceMs === null) {
        return;
      }
      const outage = { db, downMs: Date.now() - downSinceMs, lastError };
      downSinceMs = null;
      this.notifyRestored(outage);
    });

    const wrapper = new RedisClientWrapper(client);
    this.clients.set(db, wrapper);

    return wrapper;
  }

  onConnectionRestored(listener: RedisConnectionRestoredListener): void {
    this.restoredListeners.push(listener);
  }

  private notifyRestored(
    outage: Parameters<RedisConnectionRestoredListener>[0],
  ): void {
    for (const listener of this.restoredListeners) {
      try {
        listener(outage);
      } catch (e) {
        this.logger.error(
          `Redis restored listener failed: ${(e as Error).message}`,
        );
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    const disconnects: Promise<void>[] = [];
    for (const [db, wrapper] of this.clients) {
      this.logger.log(`Disconnecting Redis db:${db}`);
      disconnects.push(
        (wrapper as unknown as { client: Redis }).client
          .quit()
          .then(() => undefined),
      );
    }
    await Promise.all(disconnects);
    this.clients.clear();
  }
}
