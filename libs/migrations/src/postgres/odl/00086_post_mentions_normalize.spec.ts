import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import type { OdlDatabase } from '@opden-data-layer/odl-db-types';
import { createTestDb, withRollback } from '@opden-data-layer/test-postgres';
import { up } from './00086_post_mentions_normalize';

type Trx = Kysely<OdlDatabase>;

const AUTHOR = 'mig86-author';
const PERMLINK = 'mig86-post';

async function seedPost(trx: Trx, accounts: string[]): Promise<void> {
  await sql`
    INSERT INTO posts (author, permlink, created_unix)
    VALUES (${AUTHOR}, ${PERMLINK}, 1)
  `.execute(trx);
  for (const account of accounts) {
    await sql`
      INSERT INTO post_mentions (author, permlink, account)
      VALUES (${AUTHOR}, ${PERMLINK}, ${account})
    `.execute(trx);
  }
}

async function mentions(trx: Trx): Promise<string[]> {
  const { rows } = await sql<{ account: string }>`
    SELECT account FROM post_mentions
    WHERE author = ${AUTHOR} AND permlink = ${PERMLINK}
    ORDER BY account
  `.execute(trx);
  return rows.map((r) => r.account);
}

describe('00086_post_mentions_normalize', () => {
  const db = createTestDb();

  afterAll(async () => {
    await db.destroy();
  });

  it('normalizes captured names to valid lowercase Hive accounts and drops the rest', async () => {
    await withRollback(db, async (trx) => {
      await seedPost(trx, [
        'brujita18',
        'brujita18.',
        'holos-lotus.',
        'Alice',
        'ALICE-',
        'alice.dev',
        'foo_bar',
        'ab',
        'x'.repeat(17),
      ]);

      await up(trx as unknown as Kysely<unknown>);

      expect(await mentions(trx)).toEqual(['alice', 'alice.dev', 'brujita18', 'holos-lotus']);
    });
  });

  it('leaves valid names untouched', async () => {
    await withRollback(db, async (trx) => {
      await seedPost(trx, ['bob', 'carol.dev', 'z9-z']);

      await up(trx as unknown as Kysely<unknown>);

      expect(await mentions(trx)).toEqual(['bob', 'carol.dev', 'z9-z']);
    });
  });
});
