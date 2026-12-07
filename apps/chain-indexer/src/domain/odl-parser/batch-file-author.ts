import { isHiveAccountName } from '@opden-data-layer/common';

/**
 * Authorship of IPFS batch files: the file names its `author`, and the indexer accepts it
 * only from that account (the signer of the `batch_import`).
 * @see docs/spec/ipfs-batch-authorship.md
 */

/** Top-level `author` of a batch file as read before its `events`. */
export type BatchFileAuthor =
  | { readonly kind: 'absent' }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'value'; readonly value: string };

export type BatchFileAuthorVerdict =
  /** `author` equals the signer. */
  | 'ok'
  /** No `author`, in a block before the rule took effect: replayed as the signer's. */
  | 'legacy'
  /** No `author` (or it comes after `events`) from the activation block on. */
  | 'missing'
  /** `author` is not one Hive account name (wrong type, bad grammar, repeated key). */
  | 'invalid'
  /** `author` names another account than the signer. */
  | 'mismatch';

export function checkBatchFileAuthor(input: {
  author: BatchFileAuthor;
  signer: string;
  blockNum: number;
  requiredFromBlock: number;
}): BatchFileAuthorVerdict {
  const { author } = input;
  if (author.kind === 'absent') {
    return input.blockNum < input.requiredFromBlock ? 'legacy' : 'missing';
  }
  if (author.kind === 'invalid' || !isHiveAccountName(author.value)) {
    return 'invalid';
  }
  return author.value === input.signer ? 'ok' : 'mismatch';
}

export function isBatchFileAccepted(verdict: BatchFileAuthorVerdict): boolean {
  return verdict === 'ok' || verdict === 'legacy';
}

export class BatchFileAuthorRejectedError extends Error {
  constructor(
    readonly verdict: BatchFileAuthorVerdict,
    readonly author: BatchFileAuthor,
  ) {
    super(`BATCH_IMPORT_AUTHOR_${verdict.toUpperCase()}`);
    this.name = BatchFileAuthorRejectedError.name;
  }
}

/** A stream-json token (`stream-json` parser output). */
export type JsonToken = { readonly name: string; readonly value?: unknown };

/** Tokens that start a non-string value. */
const NON_STRING_VALUE_START = new Set([
  'startObject',
  'startArray',
  'startNumber',
  'trueValue',
  'falseValue',
  'nullValue',
]);

const TOP_LEVEL_DEPTH = 1;

/**
 * Reads the top-level `author` of a batch file from stream-json tokens. The file is
 * streamed, so `author` must come before `events`: when the top-level `events` key is
 * reached, `observe` returns what was read so far (once), and an `author` that only
 * follows `events` counts as absent.
 */
export class BatchFileAuthorReader {
  private depth = 0;
  private author: BatchFileAuthor = { kind: 'absent' };
  private authorKeySeen = false;
  private awaitingAuthorValue = false;
  private eventsReached = false;

  observe(token: JsonToken): BatchFileAuthor | null {
    if (this.eventsReached) {
      return null;
    }
    const result =
      this.depth === TOP_LEVEL_DEPTH ? this.observeTopLevel(token) : null;
    this.trackDepth(token);
    return result;
  }

  private observeTopLevel(token: JsonToken): BatchFileAuthor | null {
    if (this.awaitingAuthorValue) {
      this.readAuthorValue(token);
      return null;
    }
    if (token.name !== 'keyValue') {
      return null;
    }
    if (token.value === 'author') {
      this.onAuthorKey();
      return null;
    }
    if (token.value === 'events') {
      this.eventsReached = true;
      return this.author;
    }
    return null;
  }

  private onAuthorKey(): void {
    if (this.authorKeySeen) {
      this.author = { kind: 'invalid' };
      return;
    }
    this.authorKeySeen = true;
    this.awaitingAuthorValue = true;
  }

  private readAuthorValue(token: JsonToken): void {
    if (token.name === 'stringValue') {
      this.awaitingAuthorValue = false;
      this.author =
        typeof token.value === 'string'
          ? { kind: 'value', value: token.value }
          : { kind: 'invalid' };
      return;
    }
    if (NON_STRING_VALUE_START.has(token.name)) {
      this.awaitingAuthorValue = false;
      this.author = { kind: 'invalid' };
    }
  }

  private trackDepth(token: JsonToken): void {
    if (token.name === 'startObject' || token.name === 'startArray') {
      this.depth += 1;
      return;
    }
    if (token.name === 'endObject' || token.name === 'endArray') {
      this.depth -= 1;
    }
  }
}
