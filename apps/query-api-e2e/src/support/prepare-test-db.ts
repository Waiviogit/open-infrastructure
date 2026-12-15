/**
 * Waits for the disposable test Postgres, refuses any database other than `test`,
 * migrates it to the latest schema and seeds the platform governance object (the server
 * caches its moderators, so it must exist before the first request). Run by global setup
 * through `tsx` so workspace aliases resolve (Jest global setup does not apply module mapping).
 */
import { migrateToLatest } from '@opden-data-layer/migrations';
import {
  assertTestDatabase,
  createTestDb,
  resolveTestPostgresUrl,
  waitForTestPostgres,
} from '@opden-data-layer/test-postgres';

import { seedPlatformGovernance } from './fixtures/moderation';

async function main(): Promise<void> {
  const url = resolveTestPostgresUrl();
  assertTestDatabase(url);
  await waitForTestPostgres();
  const result = await migrateToLatest({ connectionString: url });
  if (result.error) {
    throw result.error;
  }
  const db = createTestDb();
  try {
    await seedPlatformGovernance(db);
  } finally {
    await db.destroy();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`prepare-test-db failed: ${(error as Error).message}\n`);
  process.exit(1);
});
