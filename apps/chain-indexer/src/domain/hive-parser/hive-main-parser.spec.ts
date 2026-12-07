import type { SignedBlock } from '@hiveio/dhive/lib/chain/block';

import type { AccountLastActivityService } from '../hive-social/account-last-activity.service';
import { BlockRetryRequiredError } from './block-retry-required.error';
import { HiveMainParser } from './hive-main-parser';
import type { RegisteredHiveOperationHandler } from './hive-operation-handler';

function blockWith(opCount: number): SignedBlock {
  return {
    timestamp: '2026-01-01T00:00:00',
    transactions: [
      {
        block_num: 10,
        transaction_id: 'trx-1',
        operations: Array.from({ length: opCount }, () => ['custom_json', {}]),
      },
    ],
  } as unknown as SignedBlock;
}

function parserWith(handle: jest.Mock): HiveMainParser {
  const handler = {
    operation: 'custom_json',
    handle,
  } as unknown as RegisteredHiveOperationHandler;
  const activity = {
    touchFromBlock: jest.fn().mockResolvedValue(undefined),
  } as unknown as AccountLastActivityService;
  return new HiveMainParser([handler], activity);
}

describe('HiveMainParser', () => {
  it('logs an ordinary handler error and parses the next operation', async () => {
    const handle = jest
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);

    await expect(
      parserWith(handle).parseBlock(blockWith(2)),
    ).resolves.toBeUndefined();
    expect(handle).toHaveBeenCalledTimes(2);
  });

  it('fails the block on BlockRetryRequiredError so the block loop parses it again', async () => {
    const handle = jest
      .fn()
      .mockRejectedValueOnce(new BlockRetryRequiredError('queue down'));

    await expect(parserWith(handle).parseBlock(blockWith(2))).rejects.toThrow(
      BlockRetryRequiredError,
    );
    expect(handle).toHaveBeenCalledTimes(1);
  });
});
