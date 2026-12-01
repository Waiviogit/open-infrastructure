import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { ApiKey } from '@opden-data-layer/odl-db-types';

import type { Database } from '../database';
import { KYSELY } from '../database';

export type ApiKeyLookupRow = Pick<ApiKey, 'key_id' | 'account' | 'secret_hash'>;

/**
 * Read-only access to `api_keys` (auth-api issues and revokes them).
 * Re-throws on error: the caller must tell "no such key" (401) from "lookup failed".
 */
@Injectable()
export class ApiKeysRepository {
  private readonly logger = new Logger(ApiKeysRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** Active key by its public id; `null` when missing or revoked. */
  async findActiveByKeyId(keyId: string): Promise<ApiKeyLookupRow | null> {
    try {
      const row = await this.db
        .selectFrom('api_keys')
        .select(['key_id', 'account', 'secret_hash'])
        .where('key_id', '=', keyId)
        .where('revoked_at', 'is', null)
        .executeTakeFirst();
      return row ?? null;
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }
}
