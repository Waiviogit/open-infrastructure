import { randomUUID } from 'crypto';
import type { Kysely } from 'kysely';
import type { RedisClientFactory } from '@opden-data-layer/clients';
import { migrateToLatest } from '@opden-data-layer/migrations';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';
import {
  createTestDb,
  resolveTestPostgresUrl,
  withRollback,
} from '@opden-data-layer/test-postgres';
import type { AuthDatabase } from '../database';
import { API_KEYS_MAX_ACTIVE_PER_ACCOUNT } from '../domain/api-keys/api-keys.constants';
import { ApiKeysLimitReachedError } from '../domain/api-keys/api-keys.errors';
import { ApiKeysService } from '../domain/api-keys/api-keys.service';
import { ApiKeysRepository } from './api-keys.repository';

const describeDb = process.env.POSTGRES_TEST_URL ? describe : describe.skip;

function asAuthDatabase(db: Kysely<OdlDatabase>): Kysely<AuthDatabase> {
  return db as unknown as Kysely<AuthDatabase>;
}

function keyId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 12);
}

const noopRedis = {
  getClient: () => ({ del: async () => undefined }),
} as unknown as RedisClientFactory;

describeDb('ApiKeysRepository', () => {
  const db = createTestDb();

  beforeAll(async () => {
    const migrated = await migrateToLatest({
      connectionString: resolveTestPostgresUrl(),
    });
    if (migrated.error) {
      throw migrated.error;
    }
  }, 60_000);

  afterAll(async () => {
    await db.destroy();
  });

  it('isolates keys by account on list, count and revoke', async () => {
    await withRollback(db, async (trx) => {
      const repo = new ApiKeysRepository(asAuthDatabase(trx));
      const own = await repo.insert({
        key_id: keyId(),
        account: 'alice',
        secret_hash: 'h1',
        secret_hint: 'aaaa',
        label: 'a',
      });
      await repo.insert({
        key_id: keyId(),
        account: 'bob',
        secret_hash: 'h2',
        secret_hint: 'bbbb',
        label: 'b',
      });

      expect((await repo.listActiveByAccount('alice')).map((k) => k.label)).toEqual(['a']);
      expect(await repo.revoke('bob', own.key_id, new Date())).toBe(false);
      expect(await repo.countActiveByAccount('alice')).toBe(1);

      expect(await repo.revoke('alice', own.key_id, new Date())).toBe(true);
      expect(await repo.revoke('alice', own.key_id, new Date())).toBe(false);
      expect(await repo.listActiveByAccount('alice')).toEqual([]);
      expect(await repo.countActiveByAccount('alice')).toBe(0);
    });
  });

  it('finds an active key by id and hides a revoked one', async () => {
    await withRollback(db, async (trx) => {
      const repo = new ApiKeysRepository(asAuthDatabase(trx));
      const id = keyId();
      await repo.insert({
        key_id: id,
        account: 'alice',
        secret_hash: 'h1',
        secret_hint: 'aaaa',
        label: 'a',
      });

      expect(await repo.findActiveByKeyId(id)).toEqual({
        key_id: id,
        account: 'alice',
        secret_hash: 'h1',
      });
      expect(await repo.findActiveByKeyId(keyId())).toBeNull();

      await repo.revoke('alice', id, new Date());
      expect(await repo.findActiveByKeyId(id)).toBeNull();
    });
  });

  it('lets only one of two parallel creates take the last slot', async () => {
    const account = `acc-${randomUUID()}`;
    try {
      const database = asAuthDatabase(db);
      const repo = new ApiKeysRepository(database);
      const service = new ApiKeysService(database, repo, noopRedis);
      for (let i = 0; i < API_KEYS_MAX_ACTIVE_PER_ACCOUNT - 1; i += 1) {
        await repo.insert({
          key_id: keyId(),
          account,
          secret_hash: 'h',
          secret_hint: 'cccc',
          label: `k${i}`,
        });
      }

      const results = await Promise.allSettled([
        service.create(account, 'last-a'),
        service.create(account, 'last-b'),
      ]);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.find((r) => r.status === 'rejected');
      expect(
        rejected && rejected.status === 'rejected' && rejected.reason,
      ).toBeInstanceOf(ApiKeysLimitReachedError);
      expect(await repo.countActiveByAccount(account)).toBe(
        API_KEYS_MAX_ACTIVE_PER_ACCOUNT,
      );
    } finally {
      await db.deleteFrom('api_keys').where('account', '=', account).execute();
    }
  });
});
