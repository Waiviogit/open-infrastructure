import type { Kysely } from 'kysely';
import { sql } from 'kysely';
import { migrateToLatest } from '@opden-data-layer/migrations';
import {
  createTestDb,
  resolveTestPostgresUrl,
  withRollback,
} from '@opden-data-layer/test-postgres';

import type { Database } from '../database';
import { OblOfferLinksRepository } from './obl-offer-links.repository';

const describeDb = process.env.POSTGRES_TEST_URL ? describe : describe.skip;

const P = 'ooltest';
const AUTHOR = 'x.sync';

type Exec = Kysely<unknown>;

async function insertObject(
  db: Exec,
  objectId: string,
  objectType: string,
  creator = AUTHOR,
): Promise<void> {
  await sql`
    INSERT INTO objects_core (object_id, object_type, creator, transaction_id, status)
    VALUES (${objectId}, ${objectType}, ${creator}, 'trx', 'active')
  `.execute(db);
}

async function insertLink(
  db: Exec,
  updateId: string,
  objectId: string,
  offerId: string,
  eventSeq: number,
  creator = AUTHOR,
): Promise<void> {
  await sql`
    INSERT INTO object_updates
      (update_id, object_id, update_type, creator, created_at_unix, event_seq, transaction_id, value_text)
    VALUES (${updateId}, ${objectId}, 'oblOffer', ${creator}, 1, ${eventSeq}, 'trx', ${offerId})
  `.execute(db);
}

async function vote(db: Exec, updateId: string, objectId: string, value: 'for' | 'against') {
  await sql`
    INSERT INTO validity_votes (update_id, object_id, voter, vote, event_seq, transaction_id)
    VALUES (${updateId}, ${objectId}, ${AUTHOR}, ${value}, 2, 'trx')
  `.execute(db);
}

async function insertOfferWithContract(
  db: Exec,
  offerId: string,
  client: string,
): Promise<void> {
  await sql`
    INSERT INTO obl_offers
      (offer_id, version, kind, author, name, terms, dispute_rule, created_event_seq, transaction_id)
    VALUES (${offerId}, 1, 'offer', ${AUTHOR}, 'Offer', '{}'::jsonb, 'provider', 1, 'trx')
  `.execute(db);
  await sql`
    INSERT INTO obl_contracts
      (contract_id, offer_id, offer_version, provider, client, dispute_rule, created_event_seq, transaction_id)
    VALUES (${`c-${offerId}-${client}`}, ${offerId}, 1, ${AUTHOR}, ${client}, 'provider', 1, 'trx')
  `.execute(db);
}

describeDb('OblOfferLinksRepository (db)', () => {
  const db = createTestDb();

  beforeAll(async () => {
    await migrateToLatest({ connectionString: resolveTestPostgresUrl() });
  });

  afterAll(async () => {
    await db.destroy();
  });

  async function inRollback(
    run: (repo: OblOfferLinksRepository, trx: Exec) => Promise<void>,
  ): Promise<void> {
    await withRollback(db, async (trx) => {
      await run(
        new OblOfferLinksRepository(trx as unknown as Kysely<Database>),
        trx as unknown as Exec,
      );
    });
  }

  it('finds the wrapper linked to an offer, oldest link first', async () => {
    await inRollback(async (repo, trx) => {
      await insertObject(trx, `${P}-page`, 'signed_offer');
      await insertObject(trx, `${P}-late`, 'signed_offer');
      await insertLink(trx, `${P}-u2`, `${P}-late`, `${P}-offer`, 20);
      await insertLink(trx, `${P}-u1`, `${P}-page`, `${P}-offer`, 10);

      await expect(repo.findLinkedObjectId(`${P}-offer`)).resolves.toBe(`${P}-page`);
      await expect(
        repo.findLinkedObjectId(`${P}-offer`, { excludeUpdateId: `${P}-u1` }),
      ).resolves.toBe(`${P}-late`);
      await expect(repo.findLinkedObjectId(`${P}-none`)).resolves.toBeNull();
    });
  });

  it('drops a link the creator voted against, keeps one voted for', async () => {
    await inRollback(async (repo, trx) => {
      await insertObject(trx, `${P}-page`, 'signed_offer');
      await insertLink(trx, `${P}-u1`, `${P}-page`, `${P}-offer`, 10);
      await vote(trx, `${P}-u1`, `${P}-page`, 'for');
      await expect(repo.findLinkedObjectId(`${P}-offer`)).resolves.toBe(`${P}-page`);

      await sql`UPDATE validity_votes SET vote = 'against' WHERE update_id = ${`${P}-u1`}`.execute(
        trx,
      );
      await expect(repo.findLinkedObjectId(`${P}-offer`)).resolves.toBeNull();
    });
  });

  it('ignores oblOffer rows on other object types or by another account', async () => {
    await inRollback(async (repo, trx) => {
      await insertObject(trx, `${P}-svc`, 'service_offer');
      await insertLink(trx, `${P}-u1`, `${P}-svc`, `${P}-offer`, 10);
      await insertObject(trx, `${P}-page`, 'signed_offer');
      await insertLink(trx, `${P}-u2`, `${P}-page`, `${P}-offer`, 11, 'mallory');

      await expect(repo.findLinkedObjectId(`${P}-offer`)).resolves.toBeNull();
    });
  });

  it('knows who signed a contract on any linked offer', async () => {
    await inRollback(async (repo, trx) => {
      await insertObject(trx, `${P}-page`, 'signed_offer');
      await insertOfferWithContract(trx, `${P}-basic`, 'bob');
      await insertOfferWithContract(trx, `${P}-other`, 'carol');
      await insertLink(trx, `${P}-u1`, `${P}-page`, `${P}-basic`, 10);

      await expect(repo.hasContractOnLinkedOffers(`${P}-page`, 'bob')).resolves.toBe(true);
      await expect(repo.hasContractOnLinkedOffers(`${P}-page`, AUTHOR)).resolves.toBe(true);
      await expect(repo.hasContractOnLinkedOffers(`${P}-page`, 'carol')).resolves.toBe(false);
    });
  });
});
