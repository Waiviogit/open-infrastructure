import type { BatchImportQueueRepository } from '../../../repositories';
import { BlockRetryRequiredError } from '../../hive-parser/block-retry-required.error';
import { BatchImportHandler } from './batch-import.handler';
import type { OdlEventContext } from '../odl-action-handler';

describe('BatchImportHandler', () => {
  const ctx: OdlEventContext = {
    action: 'batch_import',
    creator: 'alice',
    blockNum: 100,
    transactionIndex: 2,
    operationIndex: 1,
    odlEventIndex: 0,
    transactionId: 'trx-abc',
    timestamp: '2026-01-01T00:00:00.000Z',
    eventSeq: BigInt('123456789012'),
    eventIdIndexMap: new Map(),
  };

  function setup() {
    const queue = { enqueue: jest.fn().mockResolvedValue(undefined) };
    const handler = new BatchImportHandler(
      queue as unknown as BatchImportQueueRepository,
    );
    return { queue, handler };
  }

  it('queues the file with the signer and the position of the event', async () => {
    const { queue, handler } = setup();

    await handler.handle({ type: 'ipfs', ref: 'bafyTest' }, ctx);

    expect(queue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        trx_id: 'trx-abc',
        trx_index: 2,
        op_index: 1,
        event_index: 0,
        block_num: 100,
        block_timestamp: ctx.timestamp,
        event_seq: '123456789012',
        creator: 'alice',
        ref: 'bafyTest',
      }),
    );
  });

  it('propagates a failed insert so the block is not passed over', async () => {
    const { queue, handler } = setup();
    queue.enqueue.mockRejectedValueOnce(new Error('db down'));

    await expect(
      handler.handle({ type: 'ipfs', ref: 'bafyTest' }, ctx),
    ).rejects.toThrow(BlockRetryRequiredError);
  });

  it('does not queue an invalid payload', async () => {
    const { queue, handler } = setup();

    await handler.handle({ type: 'http', ref: 'x' }, ctx);

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it('does not queue an IPFS path instead of a bare CID', async () => {
    const { queue, handler } = setup();

    await handler.handle({ type: 'ipfs', ref: 'QmAbc/dir/file' }, ctx);

    expect(queue.enqueue).not.toHaveBeenCalled();
  });
});
