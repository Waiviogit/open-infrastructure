/**
 * Direct messages appear in the open thread (docs/apps/web/spec/messaging.md → "Send flow").
 * seed:   alice → bob first DM through the real OSL parser (creates the `dm-<pairHash>` channel + alias).
 * second: alice → bob second message in the existing channel.
 * carol:  alice → carol first DM (a `?peer=carol` draft becomes a channel).
 * Accounts `alice`, `bob`, `carol` must exist in `accounts_current` (insert by hand).
 */
import { buildMessageCreatePayload, buildOslEnvelopeOp } from '@opden-data-layer/hive-broadcast';
import type { Harness, Scenario } from '../indexer-harness';

const OSL_ID = 'osl-mainnet';

function dm(from: string, peer: string, body: string) {
  return buildOslEnvelopeOp({
    id: OSL_ID,
    action: 'message_create',
    payload: buildMessageCreatePayload({ peer, body }),
    required_posting_auths: [from],
  });
}

async function dump(h: Harness): Promise<void> {
  const channels = await h.db
    .selectFrom('channels')
    .leftJoin('channel_aliases', 'channel_aliases.channel_id', 'channels.channel_id')
    .select(['channels.channel_id', 'channels.kind', 'channel_aliases.alias'])
    .execute();
  const messages = await h.db
    .selectFrom('messages')
    .select(['channel_id', 'author', 'body'])
    .execute();
  h.log('channels', channels);
  h.log('messages', messages);
}

const scenario: Scenario = {
  async seed(h) {
    await h.hiveBlock([dm('alice', 'bob', 'first message to bob')]);
    await dump(h);
  },
  async second(h) {
    await h.hiveBlock([dm('alice', 'bob', 'second message to bob')]);
    await dump(h);
  },
  async carol(h) {
    await h.hiveBlock([dm('alice', 'carol', 'first message to carol')]);
    await dump(h);
  },
};

export default scenario;
