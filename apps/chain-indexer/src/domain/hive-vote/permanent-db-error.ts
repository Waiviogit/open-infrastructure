/**
 * SQLSTATE classes where Postgres rejects the data itself, so the same write fails again on retry:
 * 22 data exception, 23 integrity constraint violation, 54 program limit exceeded
 * (e.g. 54000 "index row size exceeds btree maximum").
 * @see https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const PERMANENT_SQLSTATE_CLASSES: ReadonlySet<string> = new Set(['22', '23', '54']);
const SQLSTATE_LENGTH = 5;
const SQLSTATE_CLASS_LENGTH = 2;

/** True when a pg error says the data cannot be written as is, not that Postgres or Hive is unavailable. */
export function isPermanentDbError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const code = (error as { code?: unknown }).code;
  if (typeof code !== 'string' || code.length !== SQLSTATE_LENGTH) {
    return false;
  }
  return PERMANENT_SQLSTATE_CLASSES.has(code.slice(0, SQLSTATE_CLASS_LENGTH));
}
