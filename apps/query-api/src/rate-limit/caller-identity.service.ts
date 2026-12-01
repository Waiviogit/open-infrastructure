import { createHash, timingSafeEqual } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  isApiKeySecretValid,
  looksLikeApiKey,
  parseApiKey,
  RedisClientFactory,
} from '@opden-data-layer/clients';
import type { Request } from 'express';
import { z } from 'zod';

import { normalizeHiveAccount } from '../auth/normalize-hive-account';
import { API_KEY_CACHE_TTL_SEC, API_KEY_HEADER } from '../constants/rate-limit.constants';
import { redisKey } from '../constants/redis-keys';
import { resolveClientIp } from '../http/client-ip';
import { ApiKeysRepository } from '../repositories/api-keys.repository';
import { ApiKeyInvalidError, type CallerIdentity } from './caller-identity';
import { rateLimitIpSubject } from './ip-subnet';

const BEARER_PREFIX = 'Bearer ';
const UNKNOWN_IP_SUBJECT = 'unknown';

/** Cached lookup: the key's owner and secret hash, or `null` for a missing / revoked key. */
const cachedApiKeySchema = z
  .object({ account: z.string().min(1), secretHash: z.string().min(1) })
  .nullable();

type CachedApiKey = z.infer<typeof cachedApiKeySchema>;

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

function singleHeader(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

function bearerToken(header: string | undefined): string | undefined {
  if (!header?.startsWith(BEARER_PREFIX)) {
    return undefined;
  }
  const token = header.slice(BEARER_PREFIX.length).trim();
  return token || undefined;
}

/**
 * Identifies the caller, in order: internal key in `X-API-Key` → API key in `X-API-Key`
 * → API key as `Authorization: Bearer opin_sk_…` → access JWT → client IP.
 * An invalid access JWT falls back to anonymous (routes that need a user keep their
 * own `JwtAccessGuard`); an invalid API key throws {@link ApiKeyInvalidError}.
 * @see docs/spec/rate-limiting.md
 */
@Injectable()
export class CallerIdentityService {
  private readonly logger = new Logger(CallerIdentityService.name);
  private readonly internalKeyHash: Buffer | null;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly apiKeys: ApiKeysRepository,
    private readonly redis: RedisClientFactory,
  ) {
    const internalKey = config.get<string>('rateLimit.internalApiKey');
    this.internalKeyHash = internalKey ? sha256(internalKey) : null;
  }

  async identify(req: Request): Promise<CallerIdentity> {
    const headerKey = singleHeader(req.headers[API_KEY_HEADER]);
    if (headerKey) {
      return this.isInternalKey(headerKey)
        ? { kind: 'internal' }
        : this.fromApiKey(headerKey, req);
    }
    const bearer = bearerToken(singleHeader(req.headers.authorization));
    if (!bearer) {
      return this.anonymous(req);
    }
    if (looksLikeApiKey(bearer)) {
      return this.fromApiKey(bearer, req);
    }
    const account = this.accountFromJwt(bearer);
    return account ? { kind: 'account', account, via: 'jwt' } : this.anonymous(req);
  }

  anonymous(req: Request): CallerIdentity {
    const ip = resolveClientIp(req);
    const ipSubject = ip
      ? sha256(rateLimitIpSubject(ip)).toString('hex')
      : UNKNOWN_IP_SUBJECT;
    return { kind: 'anonymous', ipSubject };
  }

  private isInternalKey(value: string): boolean {
    return this.internalKeyHash !== null && timingSafeEqual(sha256(value), this.internalKeyHash);
  }

  private accountFromJwt(token: string): string | null {
    try {
      const payload = this.jwt.verify<{ sub?: unknown; typ?: unknown }>(token);
      if (payload.typ !== 'access' || typeof payload.sub !== 'string' || !payload.sub) {
        return null;
      }
      return normalizeHiveAccount(payload.sub);
    } catch {
      return null;
    }
  }

  private async fromApiKey(raw: string, req: Request): Promise<CallerIdentity> {
    const parsed = parseApiKey(raw);
    if (!parsed) {
      throw new ApiKeyInvalidError();
    }
    let entry: CachedApiKey;
    try {
      entry = await this.lookup(parsed.keyId);
    } catch (e) {
      // The key cannot be checked (database down): count the caller as anonymous
      // instead of rejecting a possibly valid key.
      this.logger.error(`API key lookup failed: ${(e as Error).message}`);
      return this.anonymous(req);
    }
    if (!entry || !isApiKeySecretValid(parsed.secret, entry.secretHash)) {
      throw new ApiKeyInvalidError();
    }
    return { kind: 'account', account: entry.account, via: 'api-key', keyId: parsed.keyId };
  }

  private async lookup(keyId: string): Promise<CachedApiKey> {
    const cached = await this.readCache(keyId);
    if (cached !== undefined) {
      return cached;
    }
    const row = await this.apiKeys.findActiveByKeyId(keyId);
    const entry: CachedApiKey = row
      ? { account: row.account, secretHash: row.secret_hash }
      : null;
    await this.writeCache(keyId, entry);
    return entry;
  }

  /** `undefined` = not cached (or Redis unavailable); `null` = cached miss. */
  private async readCache(keyId: string): Promise<CachedApiKey | undefined> {
    try {
      const raw = await this.redis.getClient().get(redisKey.apiKey(keyId));
      if (raw === null) {
        return undefined;
      }
      const parsed = cachedApiKeySchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : undefined;
    } catch (e) {
      this.logger.error((e as Error).message);
      return undefined;
    }
  }

  private async writeCache(keyId: string, entry: CachedApiKey): Promise<void> {
    try {
      await this.redis
        .getClient()
        .set(redisKey.apiKey(keyId), JSON.stringify(entry), API_KEY_CACHE_TTL_SEC);
    } catch (e) {
      this.logger.error((e as Error).message);
    }
  }
}
