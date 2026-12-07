---
id: docs-apps-chain-indexer-spec-batch-import-queue
title: Batch import queue
description: How chain-indexer replays IPFS batch files from batch_import_queue — enqueue while parsing the block, ordered worker, resume after a crash, retries with backoff, statuses, alert and pruning.
type: spec
status: active
scope: chain-indexer
tags: [chain-indexer, ipfs, batch-import, odl]
updated_at: 2026-12-07
related:
  - docs/apps/chain-indexer/spec/odl-pipeline.md
  - docs/spec/ipfs-batch-authorship.md
  - docs/spec/system-alerts-reporting.md
---

# Batch import queue (`batch_import_queue`)

**Back:** [ODL pipeline § batch import](odl-pipeline.md#8-batch-import-batch_import) · **Related:** [authorship of IPFS batch files](../../../spec/ipfs-batch-authorship.md)

A `batch_import` event points at an IPFS file; the indexer replays the file's events as the signer's. The file is read outside the block loop, so the queue makes sure it is replayed exactly once even when Kubo is slow or the indexer restarts.

## Flow

1. **Enqueue.** `BatchImportHandler` validates the payload and inserts a row (`trx_id`, `op_index`, `event_index` unique; position, `event_seq`, signer, `ref`). This happens while the block is parsed, before the Redis block cursor moves on. A re-parsed block finds the row already there. When the insert fails it throws `BlockRetryRequiredError`, which the envelope dispatcher and `HiveMainParser` rethrow: the block loop retries the block instead of passing over it.
2. **Claim.** `BatchImportWorker` ticks every `BATCH_IMPORT_INTERVAL_MS` (default 2 s). It claims up to `BATCH_IMPORT_CLAIM_BATCH_SIZE` pending rows due now (`FOR UPDATE SKIP LOCKED`, chain order: block, trx, op, event), adds one to `attempts` and leases each row for `BATCH_IMPORT_CLAIM_LEASE_SEC` by moving `next_attempt_at`.
3. **Replay.** Rows are replayed one at a time in chain order. The file is read with `IpfsClient.cat(ref, { timeoutMs: BATCH_IMPORT_FETCH_TIMEOUT_MS })` and streamed as before: author gate, size and event caps, same action handlers, child `eventSeq = parent + index + 1`.
4. **Progress.** After each applied event the worker stores `next_event_index`. A later run parses the events before it again (so `event_id` links resolve) but applies only the rest. At most the event in flight during a crash is applied twice; the handlers tolerate that (`message_id` and `update_id` are deterministic, creates check existence).
5. **Outcome.**

| Outcome | When | Row |
|---------|------|-----|
| `done` | file read to the end | `finished_at` set; `batch_import_completed` notification to the signer |
| `rejected` | author check fails, file over `BATCH_IMPORT_MAX_BYTES`, invalid JSON | `last_error`; never retried |
| retry | `cat` fails or times out, the stream breaks, progress cannot be saved | stays `pending`, `next_attempt_at = now + min(30 s × 2^(attempts−1), 1 h)` |
| `failed` | a retry after `BATCH_IMPORT_MAX_ATTEMPTS` (30, about a day) | `last_error`; `error` system alert "Batch import dropped" with CID, trx and signer |

A crash between claim and outcome leaves the row `pending`; it is claimed again when the lease ends.

6. **Pruning.** At most once an hour the worker deletes `done` and `rejected` rows older than `BATCH_IMPORT_QUEUE_RETENTION_DAYS` (30). `failed` rows stay until an operator handles them.

Rows are processed in chain order, so files of one signer are applied in the order they were broadcast; a row waiting for a retry does not hold back the others.

## Operations

```sql
-- what is waiting, and why
SELECT ref, creator, block_num, attempts, to_timestamp(next_attempt_at) AS next_try, last_error
FROM batch_import_queue WHERE status = 'pending' ORDER BY next_attempt_at;

-- dropped files (system alert "Batch import dropped")
SELECT id, ref, creator, trx_id, block_num, attempts, last_error
FROM batch_import_queue WHERE status = 'failed';

-- replay a dropped file again once the CID is reachable (resumes at next_event_index)
UPDATE batch_import_queue
SET status = 'pending', attempts = 0, next_attempt_at = EXTRACT(EPOCH FROM NOW())::bigint, finished_at = NULL
WHERE id = <id>;
```

## Limits for producers

- One `batch_import` event per `custom_json` op, and **at most 250 events per file**: a child's `eventSeq` has 8 bits for its index, so a longer file overlaps the next operation's ids. The indexer itself applies up to `BATCH_IMPORT_MAX_EVENTS` (1000).
- The gateway that took the upload and chain-indexer must use the same Kubo node; otherwise every fetch times out and the row ends `failed`.

## Code

| Piece | Path |
|-------|------|
| Table | `libs/migrations/src/postgres/odl/00083_batch_import_queue.ts` |
| Repository | `apps/chain-indexer/src/repositories/batch-import-queue.repository.ts` |
| Enqueue | `apps/chain-indexer/src/domain/odl-parser/handlers/batch-import.handler.ts` |
| Worker | `apps/chain-indexer/src/domain/odl-parser/batch-import.worker.ts` |
| Block retry error | `apps/chain-indexer/src/domain/hive-parser/block-retry-required.error.ts` |
| Constants | `apps/chain-indexer/src/constants/batch-import.constants.ts` |
| Tests | `batch-import.worker.spec.ts`, `batch-import.handler.spec.ts`, `batch-import-queue.repository.db.spec.ts`, `envelope-dispatcher.spec.ts`, `hive-main-parser.spec.ts` |
