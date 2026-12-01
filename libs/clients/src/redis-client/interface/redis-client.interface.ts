export interface RedisPipelineInterface {
  hSet(key: string, field: string, value: string | number): this;
  hIncrBy(key: string, field: string, increment: number): this;
  expire(key: string, ttlSeconds: number): this;
  lPush(key: string, ...values: string[]): this;
  lTrim(key: string, start: number, stop: number): this;
  xAdd(
    stream: string,
    fields: Record<string, string>,
    options?: { maxLen?: number },
  ): this;
  exec(): Promise<void>;
}

/**
 * One stream entry from XREADGROUP / XAUTOCLAIM / XCLAIM: id + field map.
 * `fields` is empty for a pending entry already trimmed from the stream; callers should ack it.
 */
export interface RedisStreamEntry {
  id: string;
  fields: Record<string, string>;
}

export interface RedisClientInterface {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttl?: number): Promise<void>;
  /**
   * Sets key to value with TTL only if the key does not exist (SET ... NX EX).
   * @returns true if the key was set
   */
  trySetNx(
    key: string,
    value: string,
    ttlSeconds: number,
  ): Promise<boolean>;
  /**
   * Deletes the key only if its value matches `expectedValue` (for lock release by token).
   * @returns true if the key was deleted
   */
  releaseLockIfValue(key: string, expectedValue: string): Promise<boolean>;
  del(key: string): Promise<void>;
  /** INCR then EXPIRE in one MULTI. @returns the new value */
  incrWithTtl(key: string, ttlSeconds: number): Promise<number>;
  /** GETDEL: returns the value and deletes the key. */
  getDel(key: string): Promise<string | null>;
  exists(key: string): Promise<boolean>;
  hGet(key: string, field: string): Promise<string | null>;
  hSet(key: string, field: string, value: string | number): Promise<void>;
  hGetAll(key: string): Promise<Record<string, string>>;
  hIncrBy(key: string, field: string, increment: number): Promise<void>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  zIncrBy(key: string, increment: number, member: string): Promise<number>;
  zAdd(key: string, score: number, member: string): Promise<void>;
  zRangeByScore(
    key: string,
    min: number | string,
    max: number | string,
    limitOffset?: number,
    limitCount?: number,
  ): Promise<string[]>;
  /** Highest-score members first (Redis ZREVRANGE). */
  zRevRange(key: string, start: number, stop: number): Promise<string[]>;
  zRem(key: string, member: string): Promise<void>;
  pipeline(): RedisPipelineInterface;
  publish(channel: string, message: string): Promise<void>;
  xAdd(
    stream: string,
    fields: Record<string, string>,
    options?: { maxLen?: number },
  ): Promise<string>;
  /**
   * Creates a consumer group. Ignores BUSYGROUP (group already exists).
   */
  xGroupCreate(
    stream: string,
    group: string,
    id: string,
    mkstream?: boolean,
  ): Promise<void>;
  xReadGroup(
    group: string,
    consumer: string,
    streams: { key: string; id: string }[],
    options?: { count?: number; blockMs?: number },
  ): Promise<RedisStreamEntry[]>;
  /** Reassigns stale PEL entries from dead consumers (Redis XAUTOCLAIM). */
  xAutoClaim(
    stream: string,
    group: string,
    consumer: string,
    minIdleMs: number,
    start: string,
    count?: number,
  ): Promise<{ nextStart: string; entries: RedisStreamEntry[] }>;
  xPending(
    stream: string,
    group: string,
    start?: string,
    end?: string,
    count?: number,
  ): Promise<
    Array<{
      id: string;
      consumer: string;
      idleMs: number;
      deliveries: number;
    }>
  >;
  xClaim(
    stream: string,
    group: string,
    consumer: string,
    minIdleMs: number,
    ...ids: string[]
  ): Promise<RedisStreamEntry[]>;
  xAck(stream: string, group: string, ...ids: string[]): Promise<number>;
  lRange(key: string, start: number, stop: number): Promise<string[]>;
}

/** A Redis connection came back after being unreachable. */
export interface RedisConnectionOutage {
  readonly db: number;
  readonly downMs: number;
  readonly lastError: string;
}

export type RedisConnectionRestoredListener = (
  outage: RedisConnectionOutage,
) => void;

export interface RedisClientFactoryInterface {
  getClient(db?: number): RedisClientInterface;
  /** Called once per outage, when the connection is ready again. */
  onConnectionRestored(listener: RedisConnectionRestoredListener): void;
}
