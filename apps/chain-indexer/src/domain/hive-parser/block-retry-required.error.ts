/**
 * Thrown by an operation handler when the block must be parsed again rather than passed
 * over, e.g. a `batch_import` that could not be queued. The block parsers rethrow it, so the
 * block loop retries the block and the block cursor does not move.
 */
export class BlockRetryRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockRetryRequiredError';
  }
}
