import type { OdlEventContext } from '../../odl-shared';
import { PostHideHandler } from './post-hide.handler';

const BLOCK_TIME_ISO = '2026-01-01T00:00:00.000Z';
const BLOCK_TIME_UNIX = 1767225600;

function ctx(creator: string): OdlEventContext {
  return {
    action: 'post_hide',
    creator,
    blockNum: 10,
    transactionIndex: 0,
    operationIndex: 0,
    odlEventIndex: 0,
    transactionId: 'hive-trx-abc',
    timestamp: BLOCK_TIME_ISO,
    eventSeq: BigInt(42),
    eventIdIndexMap: new Map(),
  };
}

function createHandler() {
  const insertHide = jest.fn().mockResolvedValue(undefined);
  const deleteHide = jest.fn().mockResolvedValue(undefined);
  const handler = new PostHideHandler({ insertHide, deleteHide } as never);
  return { handler, insertHide, deleteHide };
}

describe('PostHideHandler', () => {
  it('stores a hide on behalf of the signer with the block time and event sequence', async () => {
    const { handler, insertHide, deleteHide } = createHandler();

    await handler.handle({ author: 'alice', permlink: 'p1', action: 'hide' }, ctx('mod1'));

    expect(insertHide).toHaveBeenCalledTimes(1);
    expect(insertHide).toHaveBeenCalledWith({
      hider: 'mod1',
      author: 'alice',
      permlink: 'p1',
      hidden_at_unix: BLOCK_TIME_UNIX,
      event_seq: BigInt(42),
    });
    expect(deleteHide).not.toHaveBeenCalled();
  });

  it('removes only the signer row on unhide', async () => {
    const { handler, insertHide, deleteHide } = createHandler();

    await handler.handle({ author: 'alice', permlink: 'p1', action: 'unhide' }, ctx('mod1'));

    expect(deleteHide).toHaveBeenCalledTimes(1);
    expect(deleteHide).toHaveBeenCalledWith('mod1', 'alice', 'p1');
    expect(insertHide).not.toHaveBeenCalled();
  });

  it('hides content that is not indexed, without looking the post up', async () => {
    const { handler, insertHide } = createHandler();

    await handler.handle({ author: 'ghost', permlink: 'x', action: 'hide' }, ctx('bob'));

    expect(insertHide).toHaveBeenCalledWith(
      expect.objectContaining({ hider: 'bob', author: 'ghost', permlink: 'x' }),
    );
  });

  it.each([
    ['a missing permlink', { author: 'alice', action: 'hide' }],
    ['an unknown action', { author: 'alice', permlink: 'p1', action: 'delete' }],
    ['an extra field', { author: 'alice', permlink: 'p1', action: 'hide', guestName: 'x' }],
    ['an empty author', { author: '', permlink: 'p1', action: 'hide' }],
    ['a permlink over the Hive limit', { author: 'alice', permlink: 'p'.repeat(257), action: 'hide' }],
  ])('drops a payload with %s without writing', async (_label, payload) => {
    const { handler, insertHide, deleteHide } = createHandler();

    await handler.handle(payload, ctx('mod1'));

    expect(insertHide).not.toHaveBeenCalled();
    expect(deleteHide).not.toHaveBeenCalled();
  });

  it('accepts a permlink at the Hive length limit', async () => {
    const { handler, insertHide } = createHandler();
    const permlink = 'p'.repeat(256);

    await handler.handle({ author: 'alice', permlink, action: 'hide' }, ctx('mod1'));

    expect(insertHide).toHaveBeenCalledWith(expect.objectContaining({ permlink }));
  });
});
