/**
 * Removes what `prepare-test-db.ts` seeded. The same test database serves the `*.db.spec.ts`
 * suites, which expect empty tables. Run by global teardown through `tsx`.
 */
import {
  assertTestDatabase,
  createTestDb,
  resolveTestPostgresUrl,
} from '@opden-data-layer/test-postgres';

import { removePlatformGovernance } from './fixtures/moderation';

async function main(): Promise<void> {
  assertTestDatabase(resolveTestPostgresUrl());
  const db = createTestDb();
  try {
    await removePlatformGovernance(db);
  } finally {
    await db.destroy();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`cleanup-test-db failed: ${(error as Error).message}\n`);
  process.exit(1);
});
