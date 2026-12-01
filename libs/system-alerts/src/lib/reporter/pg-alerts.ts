import type { LogEvent } from 'kysely';
import { SystemErrorReporter } from './system-error-reporter.service';

/** Minimal shape of a `pg` Pool, so this lib does not depend on `pg`. */
export interface PgPoolLike<TClient> {
  connect(): Promise<TClient>;
  end(): Promise<void>;
  on(event: 'error', listener: (error: Error) => void): unknown;
}

/** What Kysely's `PostgresDialect` needs from a pool. */
export interface AlertingPgPool<TClient> {
  connect(): Promise<TClient>;
  end(): Promise<void>;
}

const CONNECTIVITY_ERROR_CODES: ReadonlySet<string> = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'EAI_AGAIN',
  'EPIPE',
  // Postgres: admin_shutdown, crash_shutdown, cannot_connect_now, too_many_connections
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);
/** SQLSTATE class 08: connection exception. */
const CONNECTION_EXCEPTION_CLASS = '08';
const CONNECTIVITY_MESSAGES = [
  'timeout exceeded when trying to connect',
  'Connection terminated',
];

/** True when a pg/Kysely error means Postgres is unreachable, not a bad query. */
export function isPgConnectivityError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  const code = (error as Error & { code?: unknown }).code;
  if (typeof code === 'string') {
    if (CONNECTIVITY_ERROR_CODES.has(code) || code.startsWith(CONNECTION_EXCEPTION_CLASS)) {
      return true;
    }
  }
  return CONNECTIVITY_MESSAGES.some((text) => error.message.includes(text));
}

function reportPostgresUnreachable(
  reporter: SystemErrorReporter,
  error: unknown,
  origin: string,
): void {
  void reporter.report({
    severity: 'critical',
    category: 'infra',
    title: 'Postgres unreachable',
    lines: [`Detected by ${origin}.`],
    error,
    fingerprintKey: 'postgres-unreachable',
  });
}

/**
 * Wraps a `pg` Pool for Kysely's `PostgresDialect`: reports when a connection
 * cannot be acquired (Kysely does not log those) and listens for idle-client
 * errors (without a listener `pg` emits an unhandled `error` event, which
 * crashes the process). Errors are re-thrown unchanged.
 */
export function withPgPoolAlerts<TClient>(
  pool: PgPoolLike<TClient>,
  reporter: SystemErrorReporter,
): AlertingPgPool<TClient> {
  pool.on('error', (error) => {
    reportPostgresUnreachable(reporter, error, 'pool idle client');
  });
  return {
    connect: async () => {
      try {
        return await pool.connect();
      } catch (error) {
        if (isPgConnectivityError(error)) {
          reportPostgresUnreachable(reporter, error, 'pool connect');
        }
        throw error;
      }
    },
    end: () => pool.end(),
  };
}

/**
 * Kysely `log` callback that reports connectivity failures of queries.
 * Ordinary query errors (constraints, syntax) are left to callers.
 */
export function kyselyConnectivityAlertLog(
  reporter: SystemErrorReporter,
): (event: LogEvent) => void {
  return (event) => {
    if (event.level === 'error' && isPgConnectivityError(event.error)) {
      reportPostgresUnreachable(reporter, event.error, 'query');
    }
  };
}
