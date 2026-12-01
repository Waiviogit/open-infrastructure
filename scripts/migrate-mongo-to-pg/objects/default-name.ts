/**
 * Legacy wobject `default_name` → ODL `name` update, only for objects whose dump has no `name`
 * field of their own (Waivio showed `default_name` when no name field existed).
 */

import { mongoIdToString, normalizeLegacyFieldBody } from './utils';
import type { MongoWObject, MongoWObjectField } from './types';

export const DEFAULT_NAME_UPDATE_ID_PREFIX = 'legacy_default_name_';

/** Legacy field name that migrates to the `name` update type. */
const LEGACY_NAME_FIELD = 'name';

/** Deterministic id, so re-runs hit `ON CONFLICT (update_id) DO NOTHING`. */
export function buildDefaultNameUpdateId(objectId: string): string {
  return `${DEFAULT_NAME_UPDATE_ID_PREFIX}${objectId}`;
}

/** Trimmed `default_name`, or `null` when it is missing or blank. */
export function pickDefaultName(doc: Pick<MongoWObject, 'default_name'>): string | null {
  const raw = doc.default_name;
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * True when the dump carries a `name` field the migrator writes as a non-blank `name` update
 * (has an `_id` and a non-blank body).
 */
export function dumpHasOwnName(fields: readonly MongoWObjectField[] | undefined): boolean {
  return (
    fields?.some(
      (field) =>
        field.name?.trim() === LEGACY_NAME_FIELD &&
        mongoIdToString(field._id) !== null &&
        normalizeLegacyFieldBody(field.body).trim().length > 0,
    ) ?? false
  );
}
