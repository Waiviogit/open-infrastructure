import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { SystemErrorReporter } from '@opden-data-layer/system-alerts';
import { ConfigService } from '@nestjs/config';
import { SchedulerRegistry } from '@nestjs/schedule';
import { PostSyncQueueRow } from '@opden-data-layer/odl-db-types';

import { HiveClient } from '@opden-data-layer/clients';
import { PostSyncQueueRepository } from '../../repositories/post-sync-queue.repository';
import { PostReblogPendingRepository } from '../../repositories/post-reblog-pending.repository';
import { PostsRepository } from '../../repositories/posts.repository';
import { PostUpsertService } from '../hive-comment/post-upsert.service';
import { hivePayoutFieldsFromContent } from './hive-payout-from-content';
import { isPermanentDbError } from './permanent-db-error';

const DEFAULT_POST_SYNC_INTERVAL_MS = 30_000;
const DEFAULT_POST_SYNC_BATCH_SIZE = 50;
const DEFAULT_POST_SYNC_MAX_ATTEMPTS = 5;
const POST_SYNC_RETRY_AFTER_SEC = 60;

const HIVE_POST_SYNC_INTERVAL_NAME = 'hivePostSync';

@Injectable()
export class HivePostSyncWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HivePostSyncWorker.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly postSyncQueueRepository: PostSyncQueueRepository,
    private readonly postsRepository: PostsRepository,
    private readonly postReblogPendingRepository: PostReblogPendingRepository,
    private readonly postUpsertService: PostUpsertService,
    private readonly hiveClient: HiveClient,
    @Optional() private readonly reporter?: SystemErrorReporter,
  ) {}

  onModuleInit(): void {
    const raw = this.configService.get<number>(
      'postSync.intervalMs',
      DEFAULT_POST_SYNC_INTERVAL_MS,
    );
    const intervalMs =
      Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_POST_SYNC_INTERVAL_MS;
    const id = setInterval(() => {
      void this.runPostSyncBatch();
    }, intervalMs);
    this.schedulerRegistry.addInterval(HIVE_POST_SYNC_INTERVAL_NAME, id);
  }

  onModuleDestroy(): void {
    try {
      this.schedulerRegistry.deleteInterval(HIVE_POST_SYNC_INTERVAL_NAME);
    } catch {
      // Not registered (e.g. tests without ScheduleModule).
    }
  }

  async runPostSyncBatch(): Promise<void> {
    const batchSize = this.configService.get<number>(
      'postSync.batchSize',
      DEFAULT_POST_SYNC_BATCH_SIZE,
    );
    const maxAttempts = this.configService.get<number>(
      'postSync.maxAttempts',
      DEFAULT_POST_SYNC_MAX_ATTEMPTS,
    );

    const tasks = await this.postSyncQueueRepository.claimBatch(
      batchSize,
      POST_SYNC_RETRY_AFTER_SEC,
    );

    for (const task of tasks) {
      await this.processTask(task, maxAttempts);
    }
  }

  private async processTask(
    task: PostSyncQueueRow,
    maxAttempts: number,
  ): Promise<void> {
    const { author, permlink, enqueued_at: enqueuedAt, needs_post_create: needsPostCreate } =
      task;
    const blockIso = new Date(enqueuedAt * 1000).toISOString();

    if (needsPostCreate) {
      try {
        const result = await this.postUpsertService.ensurePostFromHiveForVoteSync(
          author,
          permlink,
          blockIso,
        );
        if (result === 'is_comment') {
          this.logger.log(
            `Sync queue: ${author}/${permlink} is a comment (depth > 0), skipping vote sync`,
          );
          await this.dropQueueAndPending(author, permlink);
          return;
        }
        if (result === 'not_found') {
          this.logger.warn(
            `Hive post not found for sync queue ${author}/${permlink} (attempt ${task.attempts})`,
          );
          if (task.attempts >= maxAttempts) {
            await this.dropQueueAndPending(author, permlink);
          } else {
            await this.postSyncQueueRepository.resetAttempt(author, permlink);
          }
          return;
        }
        await this.applyPendingReblogs(author, permlink);
      } catch (error: unknown) {
        await this.handleFailure(task, maxAttempts, 'ensurePostFromHiveForVoteSync', error);
        return;
      }
    } else {
      await this.applyPendingReblogs(author, permlink);
    }

    try {
      const [votes, hiveContent] = await Promise.all([
        this.hiveClient.getActiveVotes(author, permlink),
        this.hiveClient.getContent(author, permlink),
      ]);
      await this.postsRepository.syncActiveVotesFromHive(author, permlink, votes);
      if (hiveContent?.author?.trim()) {
        await this.postsRepository.updateHivePayoutFields(
          author,
          permlink,
          hivePayoutFieldsFromContent(hiveContent),
        );
      }
      await this.postSyncQueueRepository.deleteOne(author, permlink);
    } catch (error: unknown) {
      await this.handleFailure(task, maxAttempts, 'vote sync', error);
    }
  }

  /**
   * Hive or connection errors are retried until they pass. An error where Postgres rejects the data
   * (e.g. a key over the btree limit) fails the same way every time, so after `maxAttempts` the row
   * is dropped; pending reblogs stay for the next time a vote enqueues the post.
   */
  private async handleFailure(
    task: PostSyncQueueRow,
    maxAttempts: number,
    stage: string,
    error: unknown,
  ): Promise<void> {
    const { author, permlink, attempts } = task;
    const post = `${author}/${permlink}`;
    this.logger.error(
      `Post sync ${stage} failed ${post} (attempt ${attempts}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    if (attempts < maxAttempts) {
      await this.postSyncQueueRepository.resetAttempt(author, permlink);
      return;
    }
    if (isPermanentDbError(error)) {
      void this.reporter?.report({
        severity: 'error',
        category: 'job',
        title: 'Post sync dropped',
        lines: [`${post} dropped after ${attempts} attempts: Postgres rejects its data.`],
        error,
        context: { post },
      });
      await this.postSyncQueueRepository.deleteOne(author, permlink);
      return;
    }
    void this.reporter?.report({
      severity: 'error',
      category: 'job',
      title: 'Post sync keeps failing',
      lines: [`${post} failed ${attempts} attempts; still retrying.`],
      error,
      context: { post },
    });
    await this.postSyncQueueRepository.resetAttempt(author, permlink);
  }

  private async applyPendingReblogs(author: string, permlink: string): Promise<void> {
    const pending = await this.postReblogPendingRepository.findByPost(
      author,
      permlink,
    );
    for (const row of pending) {
      const source = await this.postsRepository.findSourcePostForReblog(
        row.author,
        row.permlink,
      );
      if (!source) {
        continue;
      }
      await this.postsRepository.insertRebloggedUser({
        author: source.author,
        permlink: source.permlink,
        account: row.account,
        reblogged_at_unix: row.reblogged_at_unix,
      });
      await this.postReblogPendingRepository.deleteOne(
        row.author,
        row.permlink,
        row.account,
      );
    }
  }

  private async dropQueueAndPending(author: string, permlink: string): Promise<void> {
    await this.postReblogPendingRepository.deleteByPost(author, permlink);
    await this.postSyncQueueRepository.deleteOne(author, permlink);
  }
}
