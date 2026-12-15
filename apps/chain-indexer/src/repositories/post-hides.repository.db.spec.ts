import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import { migrateToLatest } from '@opden-data-layer/migrations';
import {
  createTestDb,
  resolveTestPostgresUrl,
  withRollback,
} from '@opden-data-layer/test-postgres';

import type { Database } from '../database';
import { PostHidesRepository } from './post-hides.repository';

const describeDb = process.env.POSTGRES_TEST_URL ? describe : describe.skip;

const AUTHOR = 'phtest.alice';
const PERMLINK = 'p1';

type Exec = Kysely<unknown>;

interface HideRow {
  hider: string;
  hidden_at_unix: string;
}

async function hidesOfPost(db: Exec): Promise<HideRow[]> {
  const result = await sql<HideRow>`
    SELECT hider, hidden_at_unix::text AS hidden_at_unix
    FROM post_hides
    WHERE author = ${AUTHOR} AND permlink = ${PERMLINK}
    ORDER BY hider
  `.execute(db);
  return result.rows;
}

describeDb('PostHidesRepository (db)', () => {
  const db = createTestDb();

  beforeAll(async () => {
    await migrateToLatest({ connectionString: resolveTestPostgresUrl() });
  });

  afterAll(async () => {
    await db.destroy();
  });

  async function inRollback(
    run: (repo: PostHidesRepository, trx: Exec) => Promise<void>,
  ): Promise<void> {
    await withRollback(db, async (trx) => {
      await run(
        new PostHidesRepository(trx as unknown as Kysely<Database>),
        trx as unknown as Exec,
      );
    });
  }

  function hide(hider: string, hiddenAtUnix: number) {
    return {
      hider,
      author: AUTHOR,
      permlink: PERMLINK,
      hidden_at_unix: hiddenAtUnix,
      event_seq: BigInt(hiddenAtUnix),
    };
  }

  it('keeps another moderator hide when one moderator unhides', async () => {
    await inRollback(async (repo, trx) => {
      await repo.insertHide(hide('phtest.mod1', 100));
      await repo.insertHide(hide('phtest.mod2', 110));

      await repo.deleteHide('phtest.mod1', AUTHOR, PERMLINK);

      await expect(hidesOfPost(trx)).resolves.toEqual([
        { hider: 'phtest.mod2', hidden_at_unix: '110' },
      ]);
    });
  });

  it('keeps the first hide time when the same hider hides again', async () => {
    await inRollback(async (repo, trx) => {
      await repo.insertHide(hide('phtest.mod1', 100));
      await repo.insertHide(hide('phtest.mod1', 200));

      await expect(hidesOfPost(trx)).resolves.toEqual([
        { hider: 'phtest.mod1', hidden_at_unix: '100' },
      ]);
    });
  });

  it('does nothing when unhiding content the hider never hid', async () => {
    await inRollback(async (repo, trx) => {
      await repo.insertHide(hide('phtest.mod2', 100));

      await repo.deleteHide('phtest.mod1', AUTHOR, PERMLINK);

      await expect(hidesOfPost(trx)).resolves.toEqual([
        { hider: 'phtest.mod2', hidden_at_unix: '100' },
      ]);
    });
  });
});
