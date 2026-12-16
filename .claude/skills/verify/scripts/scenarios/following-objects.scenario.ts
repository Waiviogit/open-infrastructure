/**
 * Profile following-objects list (docs/apps/web/spec/pages/user-profile/routes/social-graph.md).
 * seed: `vfol-alice` follows 45 objects (three pages of USER_SOCIAL_PAGE_SIZE) through the real ODL parser.
 * probe: follow rows next to the active objects they point at.
 */
import { buildCustomJsonOp } from '@opden-data-layer/hive-broadcast';
import { sql } from 'kysely';
import type { Scenario } from '../indexer-harness';

const ODL_ID = 'odl-mainnet';
const ACCOUNT = 'vfol-alice';
const FOLLOWED_OBJECTS = 45;
const OPS_PER_BLOCK = 15;

function followedObjectOp(index: number) {
  const objectId = `vfol-obj-${String(index).padStart(2, '0')}`;
  return buildCustomJsonOp({
    required_auths: [],
    required_posting_auths: [ACCOUNT],
    id: ODL_ID,
    json: JSON.stringify({
      events: [
        { action: 'object_create', v: 1, payload: { object_id: objectId, object_type: 'restaurant' } },
        {
          action: 'update_create',
          v: 1,
          payload: { object_id: objectId, update_type: 'name', value_text: `Followed place ${index}`, locale: 'en-US' },
        },
        { action: 'object_follow', v: 1, payload: { object_id: objectId, method: 'follow' } },
      ],
    }),
  });
}

const scenario: Scenario = {
  async seed(h) {
    // The profile route 404s without an account row.
    await sql`INSERT INTO accounts_current (name) VALUES (${ACCOUNT}) ON CONFLICT (name) DO NOTHING`.execute(h.db);
    const ops = Array.from({ length: FOLLOWED_OBJECTS }, (_, i) => followedObjectOp(i + 1));
    for (let i = 0; i < ops.length; i += OPS_PER_BLOCK) {
      await h.hiveBlock(ops.slice(i, i + OPS_PER_BLOCK));
    }
  },

  async probe(h) {
    const rows = await h.db
      .selectFrom('user_object_follows as f')
      .innerJoin('objects_core as oc', 'oc.object_id', 'f.object_id')
      .select(['oc.status'])
      .select((eb) => eb.fn.countAll().as('n'))
      .where('f.account', '=', ACCOUNT)
      .groupBy('oc.status')
      .execute();
    h.log('follows by object status', rows);
  },
};

export default scenario;
