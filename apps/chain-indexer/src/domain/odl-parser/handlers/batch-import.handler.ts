import { Injectable, Logger } from '@nestjs/common';
import type { OdlActionHandler, OdlEventContext } from '../odl-action-handler';
import { batchImportPayloadSchema } from '../odl-envelope.schema';
import { BatchImportQueueRepository } from '../../../repositories';
import { BlockRetryRequiredError } from '../../hive-parser/block-retry-required.error';

/**
 * Queues a `batch_import` for `BatchImportWorker`. The row is written while the block is
 * parsed, before the block cursor moves on, so the file is replayed even when the indexer
 * stops before it is fetched. A re-parsed block finds the row already queued.
 * @see docs/apps/chain-indexer/spec/odl-pipeline.md
 */
@Injectable()
export class BatchImportHandler implements OdlActionHandler {
  readonly action = 'batch_import';
  private readonly logger = new Logger(BatchImportHandler.name);

  constructor(private readonly queue: BatchImportQueueRepository) {}

  async handle(
    payload: Record<string, unknown>,
    ctx: OdlEventContext,
  ): Promise<void> {
    const result = batchImportPayloadSchema.safeParse(payload);
    if (!result.success) {
      this.logger.warn(`Invalid batch_import payload: ${result.error.message}`);
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    try {
      await this.queue.enqueue({
        trx_id: ctx.transactionId,
        trx_index: ctx.transactionIndex,
        op_index: ctx.operationIndex,
        event_index: ctx.odlEventIndex,
        block_num: ctx.blockNum,
        block_timestamp: ctx.timestamp,
        event_seq: ctx.eventSeq.toString(),
        creator: ctx.creator,
        ref: result.data.ref,
        next_attempt_at: nowSec,
        enqueued_at: nowSec,
      });
    } catch (err: unknown) {
      throw new BlockRetryRequiredError(
        `batch_import '${result.data.ref}' could not be queued: ${(err as Error).message}`,
      );
    }
  }
}
