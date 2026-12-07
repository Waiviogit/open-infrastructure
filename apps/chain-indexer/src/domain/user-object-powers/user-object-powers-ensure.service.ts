import { Injectable } from '@nestjs/common';
import { HiveEngineClient } from '@opden-data-layer/clients';
import { UserObjectPowersRepository } from '../../repositories';

const WAIV_SYMBOL = 'WAIV';

function sumStakeAndDelegationsIn(balance: {
  stake: string;
  delegationsIn: string;
}): number {
  const stake = parseFloat(balance.stake);
  const delegIn = parseFloat(balance.delegationsIn);
  const s = Number.isFinite(stake) ? stake : 0;
  const d = Number.isFinite(delegIn) ? delegIn : 0;
  return s + d;
}

/**
 * Ensures `user_object_powers` has a row for an account (fresh Hive Engine balances on first insert).
 * One block often holds several events of one author, each emitting `user_object_powers.create`:
 * concurrent calls for the same account share one lookup, and the insert ignores an existing row.
 */
@Injectable()
export class UserObjectPowersEnsureService {
  private readonly inFlight = new Map<string, Promise<void>>();

  constructor(
    private readonly repo: UserObjectPowersRepository,
    private readonly hiveEngineClient: HiveEngineClient,
  ) {}

  async ensure(account: string): Promise<void> {
    const trimmed = account.trim();
    if (trimmed.length === 0) {
      return;
    }
    const pending = this.inFlight.get(trimmed);
    if (pending) {
      return pending;
    }
    const run = this.ensureOnce(trimmed).finally(() => {
      this.inFlight.delete(trimmed);
    });
    this.inFlight.set(trimmed, run);
    return run;
  }

  private async ensureOnce(account: string): Promise<void> {
    const existing = await this.repo.findByAccount(account);
    if (existing) {
      return;
    }
    const bal = await this.hiveEngineClient.findOneTokenBalance({
      symbol: WAIV_SYMBOL,
      account,
    });
    const waiv_power = bal ? sumStakeAndDelegationsIn(bal) : 0;
    await this.repo.create(account, waiv_power);
  }
}
