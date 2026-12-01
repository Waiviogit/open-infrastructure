import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import {
  apiKeyPreview,
  generateApiKey,
  RedisClientFactory,
} from '@opden-data-layer/clients';
import { sharedRedisKey } from '@opden-data-layer/core';
import { KYSELY_AUTH } from '../../database';
import type { ApiKey, AuthDatabase } from '../../database';
import { ApiKeysRepository } from '../../repositories/api-keys.repository';
import { API_KEYS_MAX_ACTIVE_PER_ACCOUNT } from './api-keys.constants';
import { ApiKeyNotFoundError, ApiKeysLimitReachedError } from './api-keys.errors';
import type {
  ApiKeyListResponse,
  ApiKeyView,
  CreatedApiKeyResponse,
} from './api-keys.types';

/**
 * Issues and revokes per-account API keys. `account` is always the JWT subject;
 * every repository call is scoped to it. query-api verifies the keys on requests.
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
    await this.dropQueryApiCache(keyId);
  }

  /**
   * query-api caches key lookups briefly; dropping the entry makes revocation apply
   * to the next request. On failure the cached entry still expires on its own TTL.
   */
  private async dropQueryApiCache(keyId: string): Promise<void> {
    try {
      await this.redis.getClient().del(sharedRedisKey.queryApiApiKey(keyId));
    } catch (e) {
      this.logger.warn(
        `API key ${keyId} revoked, cache not dropped: ${(e as Error).message}`,
      );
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
