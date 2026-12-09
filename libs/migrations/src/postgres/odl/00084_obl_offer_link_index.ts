import type { Kysely } from 'kysely';
import { sql } from 'kysely';

/**
 * Lookup of signed offer / request wrapper objects by OBL `offer_id`: the `oblOffer` update
 * holds the offer id in `value_text`. Used by chain-indexer (one wrapper per offer, rating
 * eligibility, OBL notifications to followers) and query-api (`object_id` on offers).
 * @see docs/spec/obl/offer-objects.md
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE INDEX IF NOT EXISTS idx_object_updates_obl_offer
    ON object_updates (value_text)
    WHERE update_type = 'oblOffer'
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_object_updates_obl_offer`.execute(db);
}
