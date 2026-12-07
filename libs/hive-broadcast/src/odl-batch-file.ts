import type { CustomJsonOp } from './hive-operations';

/**
 * ODL batch file uploaded to IPFS and referenced by a `batch_import` event.
 * `author` must be the account that signs the `batch_import`: chain-indexer rejects
 * the file otherwise, so nobody can import someone else's file under their own name.
 * @see docs/spec/ipfs-batch-authorship.md
 */
export type OdlBatchFile<E> = {
  readonly author: string;
  readonly events: readonly E[];
};

/**
 * Serializes a batch file with `author` before `events`: the indexer streams the file
 * and must know the author before it applies the first event.
 */
export function buildOdlBatchFileJson<E>(file: OdlBatchFile<E>): string {
  const author = file.author.trim();
  if (!author) {
    throw new Error('ODL batch file author is required');
  }
  return JSON.stringify({ author, events: file.events });
}

/**
 * Batch file for an op that is too large to broadcast: its events, authored by the
 * account that would have signed the op.
 */
export function buildOdlBatchFileFromOp(op: CustomJsonOp): string {
  const author = op.required_posting_auths[0] ?? op.required_auths[0];
  if (!author) {
    throw new Error('custom_json op has no signing account');
  }
  const parsed = JSON.parse(op.json) as { events?: unknown };
  if (!Array.isArray(parsed.events)) {
    throw new Error('custom_json op has no ODL events');
  }
  return buildOdlBatchFileJson({ author, events: parsed.events });
}
