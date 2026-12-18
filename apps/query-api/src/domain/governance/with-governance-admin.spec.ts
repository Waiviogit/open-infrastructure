import type {
  ObjectUpdate,
  ObjectsCore,
  ValidityVote,
} from '@opden-data-layer/odl-db-types';
import {
  DEFAULT_GOVERNANCE_SNAPSHOT,
  ObjectViewService,
  type AggregatedObject,
} from '@opden-data-layer/objects-domain';
import { withGovernanceAdmin } from './with-governance-admin';

describe('withGovernanceAdmin', () => {
  it('returns the same snapshot without an admin', () => {
    const snapshot = { ...DEFAULT_GOVERNANCE_SNAPSHOT, admins: ['base'] };

    expect(withGovernanceAdmin(snapshot, undefined)).toBe(snapshot);
  });

  it('returns the same snapshot when the account is already an admin', () => {
    const snapshot = { ...DEFAULT_GOVERNANCE_SNAPSHOT, admins: ['alice'] };

    expect(withGovernanceAdmin(snapshot, 'alice')).toBe(snapshot);
  });

  it('appends the account to a copy and leaves the input untouched', () => {
    const snapshot = { ...DEFAULT_GOVERNANCE_SNAPSHOT, admins: ['base'] };

    const result = withGovernanceAdmin(snapshot, 'alice');

    expect(result.admins).toEqual(['base', 'alice']);
    expect(snapshot.admins).toEqual(['base']);
    expect(result).not.toBe(snapshot);
  });
});

describe('withGovernanceAdmin in object resolution', () => {
  const objectId = 'obj1';

  const core: ObjectsCore = {
    object_id: objectId,
    object_type: 'place',
    creator: 'creator1',
    weight: null,
    meta_group_id: null,
    canonical: null,
    canonical_creator: null,
    transaction_id: 'tx1',
    status: 'active',
    seq: 1,
    created_at: new Date('2024-01-01T00:00:00.000Z'),
  };

  const nameUpdate: ObjectUpdate = {
    update_id: 'u1',
    object_id: objectId,
    update_type: 'name',
    creator: 'creator1',
    locale: null,
    created_at_unix: 1000,
    event_seq: BigInt(1),
    transaction_id: 'tx1',
    value_text: 'Cafe',
    value_geo: null,
    value_json: null,
    value_text_normalized: 'cafe',
    search_vector: null,
    rank_score: null,
    rank_context: null,
    rank_decisive_event_seq: null,
  };

  const aliceAgainst: ValidityVote = {
    update_id: 'u1',
    object_id: objectId,
    voter: 'alice',
    vote: 'against',
    event_seq: BigInt(10),
    transaction_id: 'tx-vote',
  };

  const carolFor: ValidityVote = {
    update_id: 'u1',
    object_id: objectId,
    voter: 'carol',
    vote: 'for',
    event_seq: BigInt(5),
    transaction_id: 'tx-vote-carol',
  };

  /** Carol's community weight outweighs Alice's while Alice is an ordinary voter. */
  const voterWaivPowers = new Map([
    ['carol', 1000],
    ['alice', 1],
  ]);

  const aggregated: AggregatedObject = {
    core,
    updates: [nameUpdate],
    validity_votes: [carolFor, aliceAgainst],
    favorites: [],
    ownerships: [],
  };

  function visibleNames(admin: string | undefined): (string | null)[] {
    const [view] = new ObjectViewService().resolve(
      [aggregated],
      voterWaivPowers,
      {
        update_types: ['name'],
        locale: 'en-US',
        include_rejected: false,
        governance: withGovernanceAdmin(DEFAULT_GOVERNANCE_SNAPSHOT, admin),
      },
    );
    return view?.fields['name']?.values.map((value) => value.value_text) ?? [];
  }

  it('keeps the update when an ordinary account is outvoted by the community', () => {
    expect(visibleNames(undefined)).toEqual(['Cafe']);
  });

  it("rejects the update when the voting account is the request's governance admin", () => {
    expect(visibleNames('alice')).toEqual([]);
  });
});
