/** Max child events replayed from one batch_import file. */
export const BATCH_IMPORT_MAX_EVENTS = 1000;

/** Max bytes read from IPFS for one batch_import file (16 MiB). */
export const BATCH_IMPORT_MAX_BYTES = 16 * 1024 * 1024;

/**
 * From this Hive block on, a batch file must name its `author` (the `batch_import` signer).
 * Files without it in earlier blocks are replayed as the signer's, as before the rule.
 * A file whose `author` names another account is rejected at any block.
 * @see docs/spec/ipfs-batch-authorship.md
 */
export const BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK = 112_600_000;

/** Interval name of the batch import queue worker in `SchedulerRegistry`. */
export const BATCH_IMPORT_WORKER_INTERVAL_NAME = 'batch-import-queue-worker';

/** Default tick of the queue worker; `BATCH_IMPORT_INTERVAL_MS` overrides it. */
export const BATCH_IMPORT_DEFAULT_INTERVAL_MS = 2_000;

/** Rows claimed per tick; they are replayed one after another. */
export const BATCH_IMPORT_CLAIM_BATCH_SIZE = 20;

/**
 * A claimed row is due again after this lease unless the worker finishes it: covers a crash
 * between claim and outcome (the next run resumes at `next_event_index`).
 */
export const BATCH_IMPORT_CLAIM_LEASE_SEC = 10 * 60;

/** Upper bound for reading one file from Kubo; a CID Kubo cannot find would otherwise hang. */
export const BATCH_IMPORT_FETCH_TIMEOUT_MS = 2 * 60 * 1000;

/** Retry delay after a failed fetch: `base * 2^(attempts - 1)`, capped. */
export const BATCH_IMPORT_RETRY_BASE_SEC = 30;
export const BATCH_IMPORT_RETRY_MAX_SEC = 60 * 60;

/** Fetch attempts before a row is marked `failed` and reported (about one day with the delays above). */
export const BATCH_IMPORT_MAX_ATTEMPTS = 30;

/** `done` and `rejected` rows are deleted after this many days. */
export const BATCH_IMPORT_QUEUE_RETENTION_DAYS = 30;

/** Longest `last_error` stored on a row. */
export const BATCH_IMPORT_ERROR_MAX_LENGTH = 500;

/** The queue worker deletes old finished rows at most this often. */
export const BATCH_IMPORT_PRUNE_EVERY_SEC = 60 * 60;
