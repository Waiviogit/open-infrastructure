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
