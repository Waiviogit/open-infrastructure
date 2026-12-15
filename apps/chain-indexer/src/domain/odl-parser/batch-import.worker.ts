import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import type { BatchImportQueueRow } from '@opden-data-layer/odl-db-types';
import { SystemErrorReporter } from '@opden-data-layer/system-alerts';
import { NotificationEmitterService } from '../notification-adapter/notification-emitter.service';
import { IpfsClient } from '@opden-data-layer/clients';
import { BatchImportQueueRepository } from '../../repositories';
import { Readable, Transform, type Duplex } from 'node:stream';
import { chain } from 'stream-chain';
import streamJson from 'stream-json';

// stream-json subpaths are not resolved cleanly with moduleResolution "node"; use typed require.
const pickModule = require('stream-json/filters/pick.js');
const pickFilter = (pickModule.default ?? pickModule) as (opts: {
  filter: string;
}) => Duplex;
const streamArrayModule = require('stream-json/streamers/stream-array.js');
const streamArrayMod = (streamArrayModule.default ?? streamArrayModule) as {
  asStream: (opts?: unknown) => Duplex;
};
import type { OdlActionHandler, OdlEventContext } from './odl-action-handler';
import { ObjectCreateHandler } from './handlers/object-create.handler';
import { UpdateCreateHandler } from './handlers/update-create.handler';
import { UpdateVoteHandler } from './handlers/update-vote.handler';
import { RankVoteHandler } from './handlers/rank-vote.handler';
import { FavoriteHandler } from './handlers/favorite.handler';
import { OwnershipHandler } from './handlers/ownership.handler';
import { UserMetadataHandler } from '../osl-parser/handlers/user-metadata.handler';
import { ChannelCreateHandler } from '../osl-parser/handlers/channel-create.handler';
import { ChannelAliasRegisterHandler } from '../osl-parser/handlers/channel-alias-register.handler';
import { ChannelMemberAddHandler } from '../osl-parser/handlers/channel-member-add.handler';
import { ChannelMemberRemoveHandler } from '../osl-parser/handlers/channel-member-remove.handler';
import { ChannelLeaveHandler } from '../osl-parser/handlers/channel-leave.handler';
import { ChannelUpdateHandler } from '../osl-parser/handlers/channel-update.handler';
import { MessageCreateHandler } from '../osl-parser/handlers/message-create.handler';
import { MessageUpdateHandler } from '../osl-parser/handlers/message-update.handler';
import { MessageDeleteHandler } from '../osl-parser/handlers/message-delete.handler';
import { MessageContextExcludeHandler } from '../osl-parser/handlers/message-context-exclude.handler';
import { PostHideHandler } from '../osl-parser/handlers/post-hide.handler';
import { ShopDeselectHandler } from './handlers/shop-deselect.handler';
import {
  BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK,
  BATCH_IMPORT_CLAIM_BATCH_SIZE,
  BATCH_IMPORT_CLAIM_LEASE_SEC,
  BATCH_IMPORT_DEFAULT_INTERVAL_MS,
  BATCH_IMPORT_ERROR_MAX_LENGTH,
  BATCH_IMPORT_FETCH_TIMEOUT_MS,
  BATCH_IMPORT_MAX_ATTEMPTS,
  BATCH_IMPORT_MAX_BYTES,
  BATCH_IMPORT_MAX_EVENTS,
  BATCH_IMPORT_PRUNE_EVERY_SEC,
  BATCH_IMPORT_QUEUE_RETENTION_DAYS,
  BATCH_IMPORT_RETRY_BASE_SEC,
  BATCH_IMPORT_RETRY_MAX_SEC,
  BATCH_IMPORT_WORKER_INTERVAL_NAME,
} from '../../constants/batch-import.constants';
import { batchImportChildEventSchema } from './odl-envelope.schema';
import {
  BatchFileAuthorReader,
  BatchFileAuthorRejectedError,
  checkBatchFileAuthor,
  isBatchFileAccepted,
  type JsonToken,
} from './batch-file-author';

const SEC_PER_DAY = 24 * 60 * 60;

/** How one claimed file ended. */
export type BatchFileOutcome =
  | { readonly kind: 'done' }
  /** The file itself is unusable (author, size, JSON): never retried. */
  | { readonly kind: 'rejected'; readonly reason: string }
  /** Fetching or reading failed, or progress could not be saved: retried later. */
  | { readonly kind: 'retry'; readonly reason: string };

/** Saving `next_event_index` failed: the file is retried, not rejected. */
class BatchProgressError extends Error {}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function nowSec(): number {
  return Math.floor(Date.now() / 1000);
}

/** Delay before the next fetch attempt: exponential from the base, capped. */
export function batchImportRetryDelaySec(attempts: number): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(
    BATCH_IMPORT_RETRY_BASE_SEC * 2 ** exponent,
    BATCH_IMPORT_RETRY_MAX_SEC,
  );
}

/**
 * Replays IPFS batch files queued in `batch_import_queue` by `BatchImportHandler`: one row at a
 * time in chain order. A file that cannot be fetched is retried with backoff and reported once
 * it gives up; a file is resumed at `next_event_index`, so a restart mid-file applies no event
 * twice except the one in flight.
 * @see docs/apps/chain-indexer/spec/odl-pipeline.md
 */
@Injectable()
export class BatchImportWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BatchImportWorker.name);
  private readonly handlerMap: Record<string, OdlActionHandler>;
  private running = false;
  private lastPruneSec = 0;

  constructor(
    private readonly ipfsClient: IpfsClient,
    private readonly config: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly queue: BatchImportQueueRepository,
    private readonly notificationEmitter: NotificationEmitterService,
    private readonly objectCreateHandler: ObjectCreateHandler,
    private readonly updateCreateHandler: UpdateCreateHandler,
    private readonly updateVoteHandler: UpdateVoteHandler,
    private readonly rankVoteHandler: RankVoteHandler,
    private readonly favoriteHandler: FavoriteHandler,
    private readonly ownershipHandler: OwnershipHandler,
    private readonly userMetadataHandler: UserMetadataHandler,
    private readonly channelCreateHandler: ChannelCreateHandler,
    private readonly channelAliasRegisterHandler: ChannelAliasRegisterHandler,
    private readonly channelMemberAddHandler: ChannelMemberAddHandler,
    private readonly channelMemberRemoveHandler: ChannelMemberRemoveHandler,
    private readonly channelLeaveHandler: ChannelLeaveHandler,
    private readonly channelUpdateHandler: ChannelUpdateHandler,
    private readonly messageCreateHandler: MessageCreateHandler,
    private readonly messageUpdateHandler: MessageUpdateHandler,
    private readonly messageDeleteHandler: MessageDeleteHandler,
    private readonly messageContextExcludeHandler: MessageContextExcludeHandler,
    private readonly postHideHandler: PostHideHandler,
    private readonly shopDeselectHandler: ShopDeselectHandler,
    @Optional() private readonly reporter?: SystemErrorReporter,
  ) {
    this.handlerMap = {
      [this.objectCreateHandler.action]: this.objectCreateHandler,
      [this.updateCreateHandler.action]: this.updateCreateHandler,
      [this.updateVoteHandler.action]: this.updateVoteHandler,
      [this.rankVoteHandler.action]: this.rankVoteHandler,
      [this.favoriteHandler.action]: this.favoriteHandler,
      [this.ownershipHandler.action]: this.ownershipHandler,
      [this.userMetadataHandler.action]: this.userMetadataHandler,
      [this.channelCreateHandler.action]: this.channelCreateHandler,
      [this.channelAliasRegisterHandler.action]:
        this.channelAliasRegisterHandler,
      [this.channelMemberAddHandler.action]: this.channelMemberAddHandler,
      [this.channelMemberRemoveHandler.action]: this.channelMemberRemoveHandler,
      [this.channelLeaveHandler.action]: this.channelLeaveHandler,
      [this.channelUpdateHandler.action]: this.channelUpdateHandler,
      [this.messageCreateHandler.action]: this.messageCreateHandler,
      [this.messageUpdateHandler.action]: this.messageUpdateHandler,
      [this.messageDeleteHandler.action]: this.messageDeleteHandler,
      [this.messageContextExcludeHandler.action]:
        this.messageContextExcludeHandler,
      [this.postHideHandler.action]: this.postHideHandler,
      [this.shopDeselectHandler.action]: this.shopDeselectHandler,
    };
  }

  onModuleInit(): void {
    const intervalMs = this.config.get<number>(
      'batchImport.intervalMs',
      BATCH_IMPORT_DEFAULT_INTERVAL_MS,
    );
    const id = setInterval(() => {
      void this.tick();
    }, intervalMs);
    this.schedulerRegistry.addInterval(BATCH_IMPORT_WORKER_INTERVAL_NAME, id);
  }

  onModuleDestroy(): void {
    try {
      this.schedulerRegistry.deleteInterval(BATCH_IMPORT_WORKER_INTERVAL_NAME);
    } catch {
      // Not registered (e.g. tests without ScheduleModule).
    }
  }

  /** One worker tick; skipped while the previous one is still running. */
  async tick(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      const rows = await this.queue.claimDue(
        BATCH_IMPORT_CLAIM_BATCH_SIZE,
        nowSec(),
        BATCH_IMPORT_CLAIM_LEASE_SEC,
      );
      for (const row of rows) {
        await this.processRow(row);
      }
      await this.pruneIfDue();
    } catch (err: unknown) {
      this.logger.error(`batch_import tick failed: ${errorMessage(err)}`);
    } finally {
      this.running = false;
    }
  }

  /** Replays one claimed file and records the outcome on its row. */
  async processRow(row: BatchImportQueueRow): Promise<void> {
    const ctx = contextFromRow(row);
    const outcome = await this.replayFile(row, ctx);
    try {
      await this.recordOutcome(row, ctx, outcome);
    } catch (err: unknown) {
      // The row stays pending and is due again after the claim lease.
      this.logger.error(
        `batch_import: could not record outcome for '${row.ref}': ${errorMessage(err)}`,
      );
    }
  }

  private async recordOutcome(
    row: BatchImportQueueRow,
    ctx: OdlEventContext,
    outcome: BatchFileOutcome,
  ): Promise<void> {
    if (outcome.kind === 'done') {
      await this.queue.finish(row.id, 'done', nowSec(), null);
      this.notifyCompleted(ctx, row.ref);
      return;
    }
    const reason = outcome.reason.slice(0, BATCH_IMPORT_ERROR_MAX_LENGTH);
    if (outcome.kind === 'rejected') {
      await this.queue.finish(row.id, 'rejected', nowSec(), reason);
      return;
    }
    if (row.attempts >= BATCH_IMPORT_MAX_ATTEMPTS) {
      await this.queue.finish(row.id, 'failed', nowSec(), reason);
      this.reportDropped(row, reason);
      return;
    }
    const delaySec = batchImportRetryDelaySec(row.attempts);
    this.logger.warn(
      `batch_import: '${row.ref}' attempt ${row.attempts}/${BATCH_IMPORT_MAX_ATTEMPTS} failed, retry in ${delaySec}s: ${reason}`,
    );
    await this.queue.scheduleRetry(row.id, nowSec() + delaySec, reason);
  }

  private async replayFile(
    row: BatchImportQueueRow,
    ctx: OdlEventContext,
  ): Promise<BatchFileOutcome> {
    let stream: Readable;
    try {
      stream = await this.ipfsClient.cat(row.ref, {
        timeoutMs: BATCH_IMPORT_FETCH_TIMEOUT_MS,
      });
    } catch (err: unknown) {
      return { kind: 'retry', reason: `fetch failed: ${errorMessage(err)}` };
    }
    return this.processEventStream(stream, ctx, row.ref, {
      startIndex: row.next_event_index,
      saveProgress: (next) => this.queue.saveProgress(row.id, next),
    });
  }

  private notifyCompleted(ctx: OdlEventContext, ref: string): void {
    this.notificationEmitter.emitWithContext(
      this.notificationEmitter.odlContext(ctx),
      {
        type: 'batch_import_completed',
        objectId: null,
        actor: ctx.creator,
        payload: { cid: ref },
      },
    );
  }

  private reportDropped(row: BatchImportQueueRow, reason: string): void {
    this.logger.error(
      `batch_import: '${row.ref}' dropped after ${row.attempts} attempts: ${reason}`,
    );
    void this.reporter?.report({
      severity: 'error',
      category: 'job',
      title: 'Batch import dropped',
      lines: [
        `CID ${row.ref} could not be read after ${row.attempts} attempts.`,
        `batch_import by @${row.creator}, trx ${row.trx_id}, block ${row.block_num}.`,
        `Last error: ${reason}`,
      ],
      context: { cid: row.ref, trxId: row.trx_id, signer: row.creator },
    });
  }

  private async pruneIfDue(): Promise<void> {
    const now = nowSec();
    if (now - this.lastPruneSec < BATCH_IMPORT_PRUNE_EVERY_SEC) {
      return;
    }
    this.lastPruneSec = now;
    const deleted = await this.queue.pruneFinished(
      now - BATCH_IMPORT_QUEUE_RETENTION_DAYS * SEC_PER_DAY,
    );
    if (deleted > 0) {
      this.logger.log(`batch_import: pruned ${deleted} finished queue rows`);
    }
  }

  /**
   * Streams the file and applies its events in order. Events before `startIndex` were applied
   * by an earlier run: they are parsed (so `event_id` links resolve) but not applied again.
   */
  private async processEventStream(
    stream: Readable,
    parentCtx: OdlEventContext,
    ref: string,
    resume: {
      startIndex: number;
      saveProgress: (nextIndex: number) => Promise<void>;
    },
  ): Promise<BatchFileOutcome> {
    let sourceError: unknown;
    stream.once('error', (err: unknown) => {
      sourceError = err;
    });

    let bytesRead = 0;
    const byteCounter = new Transform({
      transform(chunk: Buffer, _enc, cb) {
        if (bytesRead + chunk.length > BATCH_IMPORT_MAX_BYTES) {
          cb(new Error('BATCH_IMPORT_TOO_LARGE'));
          return;
        }
        bytesRead += chunk.length;
        cb(null, chunk);
      },
    });

    const pipeline = chain([
      stream,
      byteCounter,
      streamJson(),
      this.authorGate(parentCtx),
      pickFilter({ filter: 'events' }),
      streamArrayMod.asStream(),
    ]);

    let chainPromise = Promise.resolve();
    let childIndex = 0;
    const eventIdIndexMap = new Map<string, number>();

    const applyEvent = async (raw: unknown): Promise<void> => {
      const index = childIndex;
      childIndex += 1;
      if (index >= BATCH_IMPORT_MAX_EVENTS) {
        if (index === BATCH_IMPORT_MAX_EVENTS) {
          this.logger.warn(
            `batch_import: event cap ${BATCH_IMPORT_MAX_EVENTS} reached for '${ref}'; aborting rest`,
          );
        }
        return;
      }

      const parsed = batchImportChildEventSchema.safeParse(raw);
      if (!parsed.success) {
        if (index >= resume.startIndex) {
          this.logger.warn(
            `batch_import: invalid event at index ${index}: ${parsed.error.message}`,
          );
        }
        return;
      }

      const event = parsed.data;
      if (event.action === 'batch_import') {
        return;
      }

      const handler = this.handlerMap[event.action];
      if (!handler) {
        if (index >= resume.startIndex) {
          this.logger.warn(
            `batch_import: unknown action '${event.action}' at index ${index}; skipping`,
          );
        }
        return;
      }

      if (event.event_id) {
        eventIdIndexMap.set(event.event_id, index);
      }
      if (index < resume.startIndex) {
        return;
      }

      const ctx: OdlEventContext = {
        action: event.action,
        creator: parentCtx.creator,
        blockNum: parentCtx.blockNum,
        transactionIndex: parentCtx.transactionIndex,
        operationIndex: parentCtx.operationIndex,
        odlEventIndex: index,
        transactionId: parentCtx.transactionId,
        timestamp: parentCtx.timestamp,
        eventSeq: parentCtx.eventSeq + BigInt(index + 1),
        eventIdIndexMap,
      };

      try {
        await handler.handle(event.payload as Record<string, unknown>, ctx);
      } catch (err: unknown) {
        this.logger.error(
          `batch_import: handler '${event.action}' failed at child ${index}: ${errorMessage(err)}`,
        );
      }

      try {
        await resume.saveProgress(index + 1);
      } catch (err: unknown) {
        throw new BatchProgressError(
          `progress not saved: ${errorMessage(err)}`,
        );
      }
    };

    try {
      await new Promise<void>((resolve, reject) => {
        pipeline.on('data', (item: { key: number; value: unknown }) => {
          chainPromise = chainPromise.then(() => applyEvent(item.value));
          chainPromise.catch((err: unknown) => {
            pipeline.destroy(
              err instanceof Error ? err : new Error(String(err)),
            );
          });
        });
        pipeline.on('end', () => {
          void chainPromise.then(() => resolve()).catch(reject);
        });
        pipeline.on('error', (err: unknown) => {
          void chainPromise.then(() => reject(err)).catch(reject);
        });
      });
      return { kind: 'done' };
    } catch (err: unknown) {
      if (err instanceof BatchFileAuthorRejectedError) {
        this.logRejectedAuthor(err, parentCtx, ref);
        return { kind: 'rejected', reason: `author ${err.verdict}` };
      }
      if (err instanceof BatchProgressError) {
        return { kind: 'retry', reason: err.message };
      }
      if (sourceError !== undefined) {
        return {
          kind: 'retry',
          reason: `read failed: ${errorMessage(sourceError)}`,
        };
      }
      this.logger.warn(`batch_import: '${ref}' rejected: ${errorMessage(err)}`);
      return { kind: 'rejected', reason: errorMessage(err) };
    }
  }

  /**
   * Passes parser tokens through until the top-level `events` key, then lets the file
   * in only when its `author` is the `batch_import` signer: no event of a rejected
   * file is applied.
   */
  private authorGate(parentCtx: OdlEventContext): Transform {
    const reader = new BatchFileAuthorReader();
    return new Transform({
      objectMode: true,
      transform(token: JsonToken, _enc, cb) {
        const author = reader.observe(token);
        if (!author) {
          cb(null, token);
          return;
        }
        const verdict = checkBatchFileAuthor({
          author,
          signer: parentCtx.creator,
          blockNum: parentCtx.blockNum,
          requiredFromBlock: BATCH_IMPORT_AUTHOR_REQUIRED_FROM_BLOCK,
        });
        if (!isBatchFileAccepted(verdict)) {
          cb(new BatchFileAuthorRejectedError(verdict, author));
          return;
        }
        cb(null, token);
      },
    });
  }

  private logRejectedAuthor(
    err: BatchFileAuthorRejectedError,
    parentCtx: OdlEventContext,
    ref: string,
  ): void {
    // Only a mismatch carries a validated account name; other values are untrusted input.
    const named =
      err.verdict === 'mismatch' && err.author.kind === 'value'
        ? ` names @${err.author.value}`
        : '';
    this.logger.warn(
      `batch_import: '${ref}' rejected (${err.verdict}): file${named}, signed by @${parentCtx.creator} in block ${parentCtx.blockNum}`,
    );
  }
}

function contextFromRow(row: BatchImportQueueRow): OdlEventContext {
  return {
    action: 'batch_import',
    creator: row.creator,
    blockNum: Number(row.block_num),
    transactionIndex: row.trx_index,
    operationIndex: row.op_index,
    odlEventIndex: row.event_index,
    transactionId: row.trx_id,
    timestamp: row.block_timestamp,
    eventSeq: BigInt(row.event_seq),
    eventIdIndexMap: new Map(),
  };
}
