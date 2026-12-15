import { Injectable } from '@nestjs/common';
import { isHiveAccountName } from '@opden-data-layer/common';

import { AccountsCurrentRepository, UserAccountMutesRepository } from '../../repositories';
import { loadAccountAvatarUrls } from '../users/load-account-avatar-urls';
import type { ModerationListQuery } from './moderation-list.schema';
import type { MutedAccountsPageDto } from './moderation-list.types';

const EMPTY_PAGE: MutedAccountsPageDto = { items: [], cursor: null, hasMore: false };

/**
 * Accounts muted by one account (Hive `follow` / `ignore`), by name.
 * The cursor is the last account name of the previous page.
 * @see docs/spec/content-moderation.md
 */
@Injectable()
export class GetUserMutedAccountsEndpoint {
  constructor(
    private readonly mutes: UserAccountMutesRepository,
    private readonly accounts: AccountsCurrentRepository,
  ) {}

  async execute(accountName: string, query: ModerationListQuery): Promise<MutedAccountsPageDto> {
    const muter = accountName.trim();
    if (muter.length === 0) {
      return EMPTY_PAGE;
    }
    const afterName = query.cursor?.trim() ?? null;
    if (afterName !== null && !isHiveAccountName(afterName)) {
      return EMPTY_PAGE;
    }

    const names = await this.mutes.listMutedByMuter(muter, afterName, query.limit + 1);
    const hasMore = names.length > query.limit;
    const page = hasMore ? names.slice(0, query.limit) : names;
    const avatarUrls = await loadAccountAvatarUrls(this.accounts, page);

    return {
      items: page.map((name) => ({ name, avatarUrl: avatarUrls.get(name) ?? null })),
      cursor: hasMore ? page[page.length - 1] : null,
      hasMore,
    };
  }
}
