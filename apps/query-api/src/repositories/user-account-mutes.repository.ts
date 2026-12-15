import { Injectable, Inject } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { Database } from '../database';
import { KYSELY } from '../database';

@Injectable()
export class UserAccountMutesRepository {
  constructor(@Inject(KYSELY) private readonly db: Kysely<Database>) {}

  /**
   * Accounts muted (Hive ignore) by any of the given muters.
   */
  async listMutedForMuters(muters: string[]): Promise<string[]> {
    if (muters.length === 0) {
      return [];
    }
    const uniqueMuters = [...new Set(muters)];
    const rows = await this.db
      .selectFrom('user_account_mutes')
      .select('muted')
      .where('muter', 'in', uniqueMuters)
      .execute();
    return [...new Set(rows.map((r) => r.muted))];
  }

  /** Accounts muted by one muter, by name; `afterName` is the last name of the previous page. */
  async listMutedByMuter(
    muter: string,
    afterName: string | null,
    limitPlusOne: number,
  ): Promise<string[]> {
    let query = this.db
      .selectFrom('user_account_mutes')
      .select('muted')
      .where('muter', '=', muter);
    if (afterName !== null) {
      query = query.where('muted', '>', afterName);
    }
    const rows = await query.orderBy('muted', 'asc').limit(limitPlusOne).execute();
    return rows.map((row) => row.muted);
  }

  async muteExists(muter: string, muted: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('user_account_mutes')
      .select('muter')
      .where('muter', '=', muter)
      .where('muted', '=', muted)
      .executeTakeFirst();
    return row !== undefined;
  }
}
