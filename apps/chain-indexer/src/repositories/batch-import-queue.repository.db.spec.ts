import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import type { NewBatchImportQueueRow } from '@opden-data-layer/odl-db-types';
import { migrateToLatest } from '@opden-data-layer/migrations';
import {
  createTestDb,
  resolveTestPostgresUrl,
  withRollback,
} from '@opden-data-layer/test-postgres';

import type { Database } from '../database';
import { BatchImportQueueRepository } from './batch-import-queue.repository';

const describeDb = process.env.POSTGRES_TEST_URL ? describe : describe.skip;

const NOW = 1_000_000;
const LEASE_SEC = 600;

function row(
  overrides: Partial<NewBatchImportQueueRow>,
): NewBatchImportQueueRow {
  return {
    trx_id: 'trx-a',
    trx_index: 0,
    op_index: 0,
    event_index: 0,
    block_num: 100,
    block_timestamp: '2026-01-01T00:00:00',
    event_seq: '123456789012345',
    creator: 'alice',
    ref: 'bafyA',
    next_attempt_at: NOW,
    enqueued_at: NOW,
    ...overrides,
  };
}

function defined<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('expected a value');
  }
  return value;
}

describeDb('BatchImportQueueRepository (db)', () => {
  const db = createTestDb();

  beforeAll(async () => {
    await migrateToLatest({ connectionString: resolveTestPostgresUrl() });
  });

  afterAll(async () => {
    await db.destroy();
  });

  async function inRollback(
    run: (queue: BatchImportQueueRepository) => Promise<void>,
  ) {
    await withRollback(db, async (trx) => {
      await sql`DELETE FROM batch_import_queue`.execute(trx);
      await run(
        new BatchImportQueueRepository(trx as unknown as Kysely<Database>),
      );
    });
  }

  it('keeps one row per event when a block is parsed twice', async () => {
    await inRollback(async (queue) => {
      await queue.enqueue(row({}));
      await queue.enqueue(row({ ref: 'bafyOther' }));

      const claimed = await queue.claimDue(10, NOW, LEASE_SEC);
      expect(claimed.map((r) => r.ref)).toEqual(['bafyA']);
    });
  });

  it('claims due rows in chain order and leases them', async () => {
    await inRollback(async (queue) => {
      await queue.enqueue(row({ trx_id: 't3', block_num: 101, ref: 'third' }));
      await queue.enqueue(
        row({ trx_id: 't2', block_num: 100, trx_index: 1, ref: 'second' }),
      );
      await queue.enqueue(row({ trx_id: 't1', block_num: 100, ref: 'first' }));
      await queue.enqueue(
        row({ trx_id: 't4', ref: 'later', next_attempt_at: NOW + 60 }),
      );

      const claimed = await queue.claimDue(10, NOW, LEASE_SEC);

      expect(claimed.map((r) => r.ref)).toEqual(['first', 'second', 'third']);
      expect(claimed.every((r) => r.attempts === 1)).toBe(true);
      expect(
        claimed.every((r) => Number(r.next_attempt_at) === NOW + LEASE_SEC),
      ).toBe(true);
      expect(claimed[0]?.event_seq).toBe('123456789012345');
      await expect(queue.claimDue(10, NOW, LEASE_SEC)).resolves.toEqual([]);
    });
  });

  it('claims a leased row again once the lease is over and resumes its progress', async () => {
    await inRollback(async (queue) => {
      await queue.enqueue(row({}));
      const first = defined((await queue.claimDue(10, NOW, LEASE_SEC))[0]);
      await queue.saveProgress(first.id, 3);

      const [again] = await queue.claimDue(10, NOW + LEASE_SEC, LEASE_SEC);

      expect(again?.id).toBe(first.id);
      expect(again?.attempts).toBe(2);
      expect(again?.next_event_index).toBe(3);
    });
  });

  it('does not claim finished rows and retries scheduled ones when due', async () => {
    await inRollback(async (queue) => {
      await queue.enqueue(row({ trx_id: 'done', ref: 'done' }));
      await queue.enqueue(row({ trx_id: 'retry', ref: 'retry' }));
      const claimed = await queue.claimDue(10, NOW, LEASE_SEC);
      const byRef = new Map(claimed.map((r) => [r.ref, r.id]));
      await queue.finish(defined(byRef.get('done')), 'done', NOW, null);
      await queue.scheduleRetry(
        defined(byRef.get('retry')),
        NOW + 30,
        'fetch failed',
      );

      await expect(queue.claimDue(10, NOW + 29, LEASE_SEC)).resolves.toEqual(
        [],
      );
      const due = await queue.claimDue(10, NOW + 30, LEASE_SEC);

      expect(due.map((r) => [r.ref, r.last_error])).toEqual([
        ['retry', 'fetch failed'],
      ]);
    });
  });

  it('prunes done and rejected rows older than the cutoff, never failed ones', async () => {
    await inRollback(async (queue) => {
      for (const ref of [
        'old-done',
        'old-rejected',
        'old-failed',
        'new-done',
      ]) {
        await queue.enqueue(row({ trx_id: ref, ref }));
      }
      const claimed = await queue.claimDue(10, NOW, LEASE_SEC);
      const id = (ref: string) =>
        defined(claimed.find((r) => r.ref === ref)).id;
      await queue.finish(id('old-done'), 'done', NOW, null);
      await queue.finish(
        id('old-rejected'),
        'rejected',
        NOW,
        'author mismatch',
      );
      await queue.finish(id('old-failed'), 'failed', NOW, 'timeout');
      await queue.finish(id('new-done'), 'done', NOW + 100, null);

      await expect(queue.pruneFinished(NOW + 50)).resolves.toBe(2);

      const left = await sql<{
        ref: string;
      }>`SELECT ref FROM batch_import_queue ORDER BY ref`
        .execute(queue['db'])
        .then((r) => r.rows.map((x) => x.ref));
      expect(left).toEqual(['new-done', 'old-failed']);
    });
  });
});
