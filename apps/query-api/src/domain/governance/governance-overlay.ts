import { createHash } from 'node:crypto';
import {
  isHiveAccountName,
  normalizeHiveAccountInput,
} from '@opden-data-layer/common';

/**
 * Per-request governance additions on top of the platform governance object.
 * - `objectId` (`X-Governance-Object-Id`) merges another governance object.
 * - `admin` (`X-Governance-Admin`) adds one Hive account to the merged `admins`.
 * @see docs/apps/query-api/spec/governance-headers.md
 */
export interface GovernanceOverlay {
  objectId?: string;
  admin?: string;
}

export interface GovernanceOverlayInput {
  objectId?: string | null;
  admin?: string | null;
}

/** Cache key segment for requests without any governance overlay. */
export const DEFAULT_GOVERNANCE_CACHE_SEGMENT = 'default';

const GOVERNANCE_CACHE_SEGMENT_HASH_LENGTH = 16;

export class InvalidGovernanceAdminError extends Error {
  constructor(readonly value: string) {
    super(`Invalid governance admin account: '${value}'`);
    this.name = InvalidGovernanceAdminError.name;
  }
}

/**
 * Normalizes a governance admin account (trim, drop leading `@`, lowercase).
 * Returns `undefined` for an empty value; throws {@link InvalidGovernanceAdminError} for a value
 * that is not a valid Hive account name.
 */
export function parseGovernanceAdmin(
  raw: string | null | undefined,
): string | undefined {
  const trimmed = raw?.trim() ?? '';
  if (trimmed.length === 0) {
    return undefined;
  }
  const account = normalizeHiveAccountInput(trimmed);
  if (!isHiveAccountName(account)) {
    throw new InvalidGovernanceAdminError(trimmed);
  }
  return account;
}

/**
 * Builds the request overlay from raw header / tool argument values.
 * Returns `undefined` when neither value is set.
 */
export function parseGovernanceOverlay(
  input: GovernanceOverlayInput,
): GovernanceOverlay | undefined {
  const objectId = input.objectId?.trim() || undefined;
  const admin = parseGovernanceAdmin(input.admin);
  if (!objectId && !admin) {
    return undefined;
  }
  return {
    ...(objectId ? { objectId } : {}),
    ...(admin ? { admin } : {}),
  };
}

/**
 * Cache key segment for data resolved under the overlay. Raw values never become key segments.
 */
export function governanceOverlayCacheSegment(
  overlay: GovernanceOverlay | undefined,
): string {
  const objectId = overlay?.objectId?.trim() ?? '';
  const admin = overlay?.admin?.trim() ?? '';
  if (objectId.length === 0 && admin.length === 0) {
    return DEFAULT_GOVERNANCE_CACHE_SEGMENT;
  }
  return createHash('sha256')
    .update(`${objectId}\0${admin}`)
    .digest('hex')
    .slice(0, GOVERNANCE_CACHE_SEGMENT_HASH_LENGTH);
}
