/**
 * Signed offers as objects (docs/spec/obl/offer-objects.md).
 * seed:   accounts; bob publishes offer `vso-sync` and its page `vso-sync-page` (signed_offer) in ONE
 *         transaction, OBL op first, as the web offer editor does; a second tariff `vso-sync-pro` linked
 *         to the same page in one transaction; `vso-lonely` without a page (Manage → Create offer page);
 *         alice publishes request `vso-logo` with a signed_request page.
 * sign:   carol signs `vso-sync` v1 (client carol, provider bob).
 * rate:   rank_vote on the page's Quality rating from carol (signer), dave (stranger) and bob (creator).
 * probe:  writes that the guards must reject: dave edits bob's page, dave links bob's offer, bob links
 *         alice's offer, bob links an already linked offer to a new page, bob links a request to an offer page.
 * lonely2: one more offer without a page for the Manage dialog.
 */
import {
  buildObjectCreateEnvelope,
  buildOblContractSignOp,
  buildOblOfferPublishOp,
  buildOdlRankVoteOp,
  buildOdlUpdateCreateOp,
} from '@opden-data-layer/hive-broadcast';
import { sql } from 'kysely';
import type { CustomJsonOpLike, Harness, Scenario } from '../indexer-harness';

const ODL_ID = 'odl-mainnet';
const OBL_ID = 'obl-mainnet';
const PAGE_ID = 'vso-sync-page';
const REQUEST_PAGE_ID = 'vso-logo-page';
const ACCOUNTS = ['alice', 'bob', 'carol', 'dave'];
const LOCALE = 'en-US';

const TERMS = {
  pricingModel: 'fixed',
  amountUsd: '10',
  currency: 'USD',
  billingCycle: 'per 1000 checks',
  termination: { mode: 'instant', who: 'both' },
};

function publish(author: string, offerId: string, kind: 'offer' | 'request', name: string): CustomJsonOpLike {
  return buildOblOfferPublishOp({
    id: OBL_ID,
    offerId,
    author,
    kind,
    name,
    description: `${name} — signed terms.`,
    terms: TERMS,
    disputeRule: 'client',
  });
}

function pageOps(input: {
  objectId: string;
  objectType: 'signed_offer' | 'signed_request';
  creator: string;
  name: string;
  description: string;
  agentDescription: string;
  price: string;
  tags: string[];
  offerId: string;
}): CustomJsonOpLike[] {
  const text = (updateType: string, value: unknown) => ({ updateType, value, locale: LOCALE });
  const result = buildObjectCreateEnvelope({
    objectType: input.objectType,
    objectId: input.objectId,
    creator: input.creator,
    id: ODL_ID,
    language: LOCALE,
    fields: [
      text('name', input.name),
      text('tagCategory', 'Category'),
      text('aggregateRating', 'Quality'),
      text('aggregateRating', 'Value'),
      text('description', input.description),
      text('agentDescription', input.agentDescription),
      text('price', input.price),
      ...input.tags.map((tag) => text('tagCategoryItem', { category: 'Category', value: tag })),
      { updateType: 'oblOffer', value: input.offerId },
    ],
  });
  if (result.requiresIpfsBatch || result.warnings.length > 0) {
    throw new Error(`page ops: ${JSON.stringify(result.warnings)} ipfs=${result.requiresIpfsBatch}`);
  }
  return result.ops;
}

function link(creator: string, objectId: string, offerId: string): CustomJsonOpLike {
  return buildOdlUpdateCreateOp({
    id: ODL_ID,
    objectId,
    creator,
    updateType: 'oblOffer',
    valueKind: 'text',
    value: offerId,
    required_posting_auths: [creator],
  });
}

async function ratingUpdateId(h: Harness, aspect: string): Promise<string> {
  const row = await h.db
    .selectFrom('object_updates')
    .select('update_id')
    .where('object_id', '=', PAGE_ID)
    .where('update_type', '=', 'aggregateRating')
    .where('value_text', '=', aspect)
    .executeTakeFirstOrThrow();
  return row.update_id;
}

async function dumpLinks(h: Harness, label: string): Promise<void> {
  const rows = await h.db
    .selectFrom('object_updates')
    .select(['object_id', 'creator', 'value_text', 'transaction_id'])
    .where('update_type', '=', 'oblOffer')
    .orderBy('event_seq')
    .execute();
  h.log(`${label}: oblOffer updates`, rows);
}

const scenario: Scenario = {
  async seed(h) {
    for (const name of ACCOUNTS) {
      await sql`INSERT INTO accounts_current (name) VALUES (${name}) ON CONFLICT (name) DO NOTHING`.execute(h.db);
    }

    const syncBlock = await h.hiveBlock(
      [
        publish('bob', 'vso-sync', 'offer', 'X Sync'),
        ...pageOps({
          objectId: PAGE_ID,
          objectType: 'signed_offer',
          creator: 'bob',
          name: 'X Sync — X activity for your objects',
          description:
            'Keeps your objects up to date with their **X posts**. For 30 days the service checks the linked accounts and writes a short activity note per post.',
          agentDescription:
            'Buy this instead of running X monitoring yourself: sign once, pay a check quota in WAIV and send a service order with `objectIds`.',
          price: '$10 per 1000 checks · 30 days',
          tags: ['twitter', 'monitoring', 'sync'],
          offerId: 'vso-sync',
        }),
      ],
      { oneTx: true },
    );
    console.log(`offer + page: one transaction in block ${syncBlock}`);

    await h.hiveBlock(
      [publish('bob', 'vso-sync-pro', 'offer', 'X Sync Pro'), link('bob', PAGE_ID, 'vso-sync-pro')],
      { oneTx: true },
    );
    await h.hiveBlock([publish('bob', 'vso-lonely', 'offer', 'Lonely offer without a page')]);
    await h.hiveBlock(
      [
        publish('alice', 'vso-logo', 'request', 'Logo design'),
        ...pageOps({
          objectId: REQUEST_PAGE_ID,
          objectType: 'signed_request',
          creator: 'alice',
          name: 'Logo for a coffee shop',
          description: 'Looking for a designer to draw a logo for a small coffee shop.',
          agentDescription: 'Deliver an SVG logo and two PNG sizes.',
          price: '$150 fixed',
          tags: ['design', 'logo'],
          offerId: 'vso-logo',
        }),
      ],
      { oneTx: true },
    );

    h.log(
      'objects_core',
      await h.db
        .selectFrom('objects_core')
        .select(['object_id', 'object_type', 'creator', 'transaction_id'])
        .where('object_id', 'like', 'vso-%')
        .execute(),
    );
    h.log(
      'obl_offers',
      await h.db
        .selectFrom('obl_offers')
        .select(['offer_id', 'version', 'author', 'kind', 'status', 'transaction_id'])
        .where('offer_id', 'like', 'vso-%')
        .execute(),
    );
    await dumpLinks(h, 'after seed');
  },

  /** Another offer without a page (`LONELY_OFFER`, default vso-lonely-2) for one more run of the Manage dialog. */
  async lonely2(h) {
    const offerId = process.env.LONELY_OFFER ?? 'vso-lonely-2';
    await h.hiveBlock([publish('bob', offerId, 'offer', 'Another offer without a page')]);
    console.log(`published ${offerId}`);
  },

  async sign(h) {
    await h.hiveBlock([
      buildOblContractSignOp({
        id: OBL_ID,
        contractId: 'vso-contract-carol',
        offerId: 'vso-sync',
        offerVersion: 1,
        provider: 'bob',
        client: 'carol',
        signer: 'carol',
      }),
    ]);
    h.log(
      'obl_contracts',
      await h.db
        .selectFrom('obl_contracts')
        .select(['contract_id', 'offer_id', 'offer_version', 'provider', 'client'])
        .execute(),
    );
  },

  async rate(h) {
    const quality = await ratingUpdateId(h, 'Quality');
    for (const [voter, rank] of [
      ['carol', 9000],
      ['dave', 2000],
      ['bob', 10000],
    ] as const) {
      await h.hiveBlock([
        buildOdlRankVoteOp({ id: ODL_ID, updateId: quality, objectId: PAGE_ID, voter, rank }),
      ]);
    }
    h.log(
      'rank_votes on Quality',
      await h.db.selectFrom('rank_votes').select(['voter', 'rank']).where('update_id', '=', quality).execute(),
    );
  },

  async probe(h) {
    await h.hiveBlock([
      buildOdlUpdateCreateOp({
        id: ODL_ID,
        objectId: PAGE_ID,
        creator: 'dave',
        updateType: 'description',
        valueKind: 'text',
        value: 'dave rewrites the page',
        locale: LOCALE,
        required_posting_auths: ['dave'],
      }),
    ]);
    await h.hiveBlock([link('dave', PAGE_ID, 'vso-lonely')]);
    await h.hiveBlock([link('bob', PAGE_ID, 'vso-logo')]);
    await h.hiveBlock(
      pageOps({
        objectId: 'vso-thief-page',
        objectType: 'signed_offer',
        creator: 'bob',
        name: 'Second page for the same offer',
        description: 'Should not link',
        agentDescription: 'Should not link',
        price: '$1',
        tags: [],
        offerId: 'vso-sync',
      }),
      { oneTx: true },
    );
    await h.hiveBlock(
      [publish('bob', 'vso-bob-req', 'request', 'Bob needs a logo'), link('bob', PAGE_ID, 'vso-bob-req')],
      { oneTx: true },
    );
    await dumpLinks(h, 'after probes');
    h.log(
      'description updates on the page',
      await h.db
        .selectFrom('object_updates')
        .select(['creator', 'value_text'])
        .where('object_id', '=', PAGE_ID)
        .where('update_type', '=', 'description')
        .execute(),
    );
  },
};

export default scenario;
