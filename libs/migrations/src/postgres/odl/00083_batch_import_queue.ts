import type { Kysely } from 'kysely';
import { sql } from 'kysely';

/**
 * Durable queue of `batch_import` events. chain-indexer writes a row while it parses the
 * block (before the block cursor moves on) and a worker replays the IPFS file from it, so a
 * fetch failure or a restart mid-file no longer loses the batch: the row is retried and
 * resumes at `next_event_index`.
 * @see docs/apps/chain-indexer/spec/odl-pipeline.md
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE batch_import_queue (
      id               BIGSERIAL PRIMARY KEY,
      trx_id           TEXT NOT NULL,
      trx_index        INTEGER NOT NULL,
      op_index         INTEGER NOT NULL,
      event_index      INTEGER NOT NULL,
      block_num        BIGINT NOT NULL,
      block_timestamp  TEXT NOT NULL,
      event_seq        BIGINT NOT NULL,
      creator          TEXT NOT NULL,
      ref              TEXT NOT NULL,
      status           TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'done', 'rejected', 'failed')),
      attempts         INTEGER NOT NULL DEFAULT 0,
      next_attempt_at  BIGINT NOT NULL,
      next_event_index INTEGER NOT NULL DEFAULT 0,
      last_error       TEXT,
      enqueued_at      BIGINT NOT NULL,
      finished_at      BIGINT,
      UNIQUE (trx_id, op_index, event_index)
    )
  `.execute(db);

  await sql`
    CREATE INDEX idx_batch_import_queue_pending
    ON batch_import_queue (next_attempt_at, block_num, trx_index, op_index, event_index)
    WHERE status = 'pending'
  `.execute(db);

  await sql`
    CREATE INDEX idx_batch_import_queue_finished
    ON batch_import_queue (finished_at)
    WHERE status IN ('done', 'rejected')
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE IF EXISTS batch_import_queue`.execute(db);
}
