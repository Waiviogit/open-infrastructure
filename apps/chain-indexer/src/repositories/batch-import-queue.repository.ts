import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import type {
  BatchImportQueueRow,
  NewBatchImportQueueRow,
} from '@opden-data-layer/odl-db-types';
import type { Database } from '../database';
import { KYSELY } from '../database';

/** Data access for `batch_import_queue`. Times are Unix seconds. */
@Injectable()
export class BatchImportQueueRepository {
  private readonly logger = new Logger(BatchImportQueueRepository.name);

  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /** Inserts the row; a row for the same event (re-parsed block) is kept as is. */
  async enqueue(row: NewBatchImportQueueRow): Promise<void> {
    await this.db
      .insertInto('batch_import_queue')
      .values(row)
      .onConflict((oc) =>
        oc.columns(['trx_id', 'op_index', 'event_index']).doNothing(),
      )
      .execute();
  }

  /**
   * Claims up to `limit` pending rows due at `nowSec`, chain order first: bumps `attempts` and
   * moves `next_attempt_at` to `nowSec + leaseSec`, so a row left by a crash is due again later.
   */
  async claimDue(
    limit: number,
    nowSec: number,
    leaseSec: number,
  ): Promise<BatchImportQueueRow[]> {
    try {
      const { rows } = await sql<BatchImportQueueRow>`
        WITH picked AS (
          SELECT id
          FROM batch_import_queue
          WHERE status = 'pending' AND next_attempt_at <= ${nowSec}
          ORDER BY next_attempt_at, block_num, trx_index, op_index, event_index
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        )
        UPDATE batch_import_queue q
        SET attempts = q.attempts + 1,
            next_attempt_at = ${nowSec + leaseSec}
        FROM picked
        WHERE q.id = picked.id
        RETURNING q.*
      `.execute(this.db);
      return [...rows].sort(compareChainOrder);
    } catch (e) {
      this.logger.error((e as Error).message);
      return [];
    }
  }

  async saveProgress(id: string, nextEventIndex: number): Promise<void> {
    await this.db
      .updateTable('batch_import_queue')
      .set({ next_event_index: nextEventIndex })
      .where('id', '=', id)
      .execute();
  }

  async finish(
    id: string,
    status: 'done' | 'rejected' | 'failed',
    nowSec: number,
    error: string | null,
  ): Promise<void> {
    await this.db
      .updateTable('batch_import_queue')
      .set({ status, finished_at: nowSec, last_error: error })
      .where('id', '=', id)
      .execute();
  }

  async scheduleRetry(
    id: string,
    nextAttemptAt: number,
    error: string,
  ): Promise<void> {
    await this.db
      .updateTable('batch_import_queue')
      .set({ next_attempt_at: nextAttemptAt, last_error: error })
      .where('id', '=', id)
      .execute();
  }

  /** Deletes `done` and `rejected` rows finished before `beforeSec`; returns how many. */
  async pruneFinished(beforeSec: number): Promise<number> {
    try {
      const result = await this.db
        .deleteFrom('batch_import_queue')
        .where('status', 'in', ['done', 'rejected'])
        .where(sql<boolean>`finished_at < ${beforeSec}`)
        .executeTakeFirst();
      return Number(result.numDeletedRows);
    } catch (e) {
      this.logger.error((e as Error).message);
      return 0;
    }
  }
}

function compareChainOrder(
  a: BatchImportQueueRow,
  b: BatchImportQueueRow,
): number {
  return (
    Number(a.block_num) - Number(b.block_num) ||
    a.trx_index - b.trx_index ||
    a.op_index - b.op_index ||
    a.event_index - b.event_index
  );
}
