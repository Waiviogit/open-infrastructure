import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import {
  apiKeyPreview,
  generateApiKey,
  isApiKeySecretValid,
  parseApiKey,
  RedisClientFactory,
} from '@opden-data-layer/clients';
import { sharedRedisKey } from '@opden-data-layer/core';
import { KYSELY_AUTH } from '../../database';
import type { ApiKey, AuthDatabase } from '../../database';
import { ApiKeysRepository } from '../../repositories/api-keys.repository';
import { API_KEYS_MAX_ACTIVE_PER_ACCOUNT } from './api-keys.constants';
import {
  ApiKeyInvalidError,
  ApiKeyNotFoundError,
  ApiKeysLimitReachedError,
} from './api-keys.errors';
import type {
  ApiKeyListResponse,
  ApiKeyView,
  CreatedApiKeyResponse,
  VerifiedApiKey,
} from './api-keys.types';

/** Caches of key lookups kept by the services that verify keys; dropped on revocation. */
const CACHED_LOOKUP_KEYS = [sharedRedisKey.queryApiApiKey, sharedRedisKey.ipfsGatewayApiKey];

/**
 * Issues and revokes per-account API keys. `account` is always the JWT subject;
 * every repository call is scoped to it. query-api verifies the keys on requests itself;
 * other services (ipfs-gateway) ask {@link ApiKeysService.verify} through the internal route.
 * @see docs/apps/auth-api/spec/api-keys.md
 */
@Injectable()
export class ApiKeysService {
  private readonly logger = new Logger(ApiKeysService.name);

  constructor(
    @Inject(KYSELY_AUTH) private readonly db: Kysely<AuthDatabase>,
    private readonly keys: ApiKeysRepository,
    private readonly redis: RedisClientFactory,
  ) {}

  async list(account: string): Promise<ApiKeyListResponse> {
    const rows = await this.keys.listActiveByAccount(account);
    return { items: rows.map(toView), maxActive: API_KEYS_MAX_ACTIVE_PER_ACCOUNT };
  }

  /**
   * Lock → count → insert in one transaction, so two parallel creates cannot both
   * pass the limit check.
   */
  async create(account: string, label: string): Promise<CreatedApiKeyResponse> {
    const generated = generateApiKey();
    const row = await this.db.transaction().execute(async (trx) => {
      await this.keys.lockAccount(account, trx);
      const active = await this.keys.countActiveByAccount(account, trx);
      if (active >= API_KEYS_MAX_ACTIVE_PER_ACCOUNT) {
        throw new ApiKeysLimitReachedError(API_KEYS_MAX_ACTIVE_PER_ACCOUNT);
      }
      return this.keys.insert(
        {
          key_id: generated.keyId,
          account,
          secret_hash: generated.secretHash,
          secret_hint: generated.secretHint,
          label,
        },
        trx,
      );
    });
    return { ...toView(row), key: generated.key };
  }

  async revoke(account: string, keyId: string): Promise<void> {
    const revoked = await this.keys.revoke(account, keyId, new Date());
    if (!revoked) {
      throw new ApiKeyNotFoundError(keyId);
    }
    await Promise.all(CACHED_LOOKUP_KEYS.map((keyOf) => this.dropCachedLookup(keyOf(keyId))));
  }

  /**
   * The owner of a presented key. Throws {@link ApiKeyInvalidError} for a malformed,
   * unknown, revoked or wrong key; a database error is re-thrown as is.
   */
  async verify(key: string): Promise<VerifiedApiKey> {
    const parsed = parseApiKey(key);
    if (!parsed) {
      throw new ApiKeyInvalidError();
    }
    const row = await this.keys.findActiveByKeyId(parsed.keyId);
    if (!row || !isApiKeySecretValid(parsed.secret, row.secret_hash)) {
      throw new ApiKeyInvalidError();
    }
    return { valid: true, account: row.account, keyId: row.key_id };
  }

  /**
   * query-api and ipfs-gateway cache key lookups briefly; dropping the entries makes
   * revocation apply to the next request. On failure an entry still expires on its own TTL.
   */
  private async dropCachedLookup(redisKey: string): Promise<void> {
    try {
      await this.redis.getClient().del(redisKey);
    } catch (e) {
      this.logger.warn(`API key revoked, cache ${redisKey} not dropped: ${(e as Error).message}`);
    }
  }
}

function toView(row: ApiKey): ApiKeyView {
  return {
    keyId: row.key_id,
    preview: apiKeyPreview(row.key_id, row.secret_hint),
    label: row.label,
    createdAt: row.created_at.toISOString(),
  };
}
