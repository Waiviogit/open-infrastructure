import { Inject, Injectable, Logger } from '@nestjs/common';
import { sql, type Kysely } from 'kysely';
import { KYSELY_AUTH } from '../database';
import type { ApiKey, AuthDatabase, NewApiKey } from '../database';

type DbExecutor = Kysely<AuthDatabase>;

export type ApiKeyLookupRow = Pick<ApiKey, 'key_id' | 'account' | 'secret_hash'>;

/** Namespaces the advisory lock key so it never shares a hash space with other lock users. */
const API_KEYS_LOCK_KEY_PREFIX = 'api_keys';

/**
 * Per-account API keys. Every query filters on `account`, so ownership is enforced
 * in SQL. Reads return `[]` on error; writes and transactional checks re-throw.
 */
@Injectable()
export class ApiKeysRepository {
  private readonly logger = new Logger(ApiKeysRepository.name);

  constructor(@Inject(KYSELY_AUTH) private readonly db: Kysely<AuthDatabase>) {}

  executor(trx?: DbExecutor): DbExecutor {
    return trx ?? this.db;
  }

  /** Serializes key creation for one account until the surrounding transaction ends. */
  async lockAccount(account: string, trx: DbExecutor): Promise<void> {
    const key = `${API_KEYS_LOCK_KEY_PREFIX}:${account}`;
    try {
      await sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}::text, 0))`.execute(
        trx,
      );
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  async countActiveByAccount(account: string, trx?: DbExecutor): Promise<number> {
    try {
      const result = await this.executor(trx)
        .selectFrom('api_keys')
        .select((eb) => eb.fn.countAll<string>().as('count'))
        .where('account', '=', account)
        .where('revoked_at', 'is', null)
        .executeTakeFirst();
      return Number(result?.count ?? 0);
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  async listActiveByAccount(account: string): Promise<ApiKey[]> {
    try {
      return await this.db
        .selectFrom('api_keys')
        .selectAll()
        .where('account', '=', account)
        .where('revoked_at', 'is', null)
        .orderBy('created_at', 'desc')
        .execute();
    } catch (e) {
      this.logger.error((e as Error).message);
      return [];
    }
  }

  /**
   * Active key by its public id; `null` when missing or revoked. Re-throws on error:
   * the caller must tell "no such key" from "lookup failed".
   */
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

  async insert(row: NewApiKey, trx?: DbExecutor): Promise<ApiKey> {
    try {
      return await this.executor(trx)
        .insertInto('api_keys')
        .values(row)
        .returningAll()
        .executeTakeFirstOrThrow();
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }

  /** @returns false when the key does not exist, belongs to another account or is already revoked. */
  async revoke(account: string, keyId: string, revokedAt: Date): Promise<boolean> {
    try {
      const result = await this.db
        .updateTable('api_keys')
        .set({ revoked_at: revokedAt })
        .where('key_id', '=', keyId)
        .where('account', '=', account)
        .where('revoked_at', 'is', null)
        .executeTakeFirst();
      return Number(result.numUpdatedRows) > 0;
    } catch (e) {
      this.logger.error((e as Error).message);
      throw e;
    }
  }
}
