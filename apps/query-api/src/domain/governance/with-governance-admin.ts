import type { GovernanceSnapshot } from '@opden-data-layer/objects-domain';

/**
 * Adds one account to the snapshot `admins`. Returns the same snapshot when there is nothing to
 * add, otherwise a copy: cached snapshots are never mutated.
 */
export function withGovernanceAdmin(
  snapshot: GovernanceSnapshot,
  admin: string | undefined,
): GovernanceSnapshot {
  if (!admin || snapshot.admins.includes(admin)) {
    return snapshot;
  }
  return { ...snapshot, admins: [...snapshot.admins, admin] };
}
