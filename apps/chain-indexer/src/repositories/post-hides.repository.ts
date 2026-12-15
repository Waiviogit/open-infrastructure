import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { NewPostHide } from '@opden-data-layer/odl-db-types';
import type { Database } from '../database';
import { KYSELY } from '../database';

type DbExecutor = Kysely<Database>;

/**
 * Hidden Hive content keyed by `(author, permlink)`, one row per hider.
 * Writes are not caught here: a failed write must fail the event, not be dropped.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class PostHidesRepository {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  executor(trx?: DbExecutor): DbExecutor {
    return trx ?? this.db;
  }

  /** Keeps the first hide of a hider: a repeated hide does not move `hidden_at_unix`. */
  async insertHide(row: NewPostHide, trx?: DbExecutor): Promise<void> {
    await this.executor(trx)
      .insertInto('post_hides')
      .values(row)
      .onConflict((oc) => oc.columns(['author', 'permlink', 'hider']).doNothing())
      .execute();
  }

  /** Removes only the given hider's row; other hiders keep the content hidden. */
  async deleteHide(
    hider: string,
    author: string,
    permlink: string,
    trx?: DbExecutor,
  ): Promise<void> {
    await this.executor(trx)
      .deleteFrom('post_hides')
      .where('author', '=', author)
      .where('permlink', '=', permlink)
      .where('hider', '=', hider)
      .execute();
  }
}
