import type { Kysely } from 'kysely';
import { sql } from 'kysely';

/**
 * Per-account API keys. auth-api issues and revokes them; query-api only reads
 * them to identify the caller. Only the SHA-256 of the secret part is stored, plus
 * its last characters (`secret_hint`) so the owner can recognize a key in a list.
 * @see docs/apps/auth-api/spec/api-keys.md
 * @see docs/spec/rate-limiting.md
 */
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE api_keys (
      key_id      TEXT PRIMARY KEY,
      account     TEXT NOT NULL,
      secret_hash TEXT NOT NULL,
      secret_hint TEXT NOT NULL,
      label       TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      revoked_at  TIMESTAMPTZ
    )
  `.execute(db);

  await sql`
    CREATE INDEX idx_api_keys_account_created
    ON api_keys (account, created_at DESC)
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP INDEX IF EXISTS idx_api_keys_account_created`.execute(db);
  await sql`DROP TABLE IF EXISTS api_keys`.execute(db);
}
