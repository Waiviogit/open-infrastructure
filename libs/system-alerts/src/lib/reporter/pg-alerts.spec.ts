import {
  isPgConnectivityError,
  kyselyConnectivityAlertLog,
  withPgPoolAlerts,
} from './pg-alerts';
import type { SystemErrorReporter } from './system-error-reporter.service';

function withCode(message: string, code: string): Error {
  return Object.assign(new Error(message), { code });
}

describe('isPgConnectivityError', () => {
  it.each([
    withCode('connect ECONNREFUSED 127.0.0.1:5432', 'ECONNREFUSED'),
    withCode('the database system is shutting down', '57P01'),
    withCode('connection failure', '08006'),
    new Error('timeout exceeded when trying to connect'),
  ])('detects %s', (error) => {
    expect(isPgConnectivityError(error)).toBe(true);
  });

  it.each([
    withCode('duplicate key value', '23505'),
    withCode('syntax error', '42601'),
    'not an error',
  ])('ignores %s', (error) => {
    expect(isPgConnectivityError(error)).toBe(false);
  });
});

describe('kyselyConnectivityAlertLog', () => {
  it('reports only connectivity errors', () => {
    const reporter = { report: jest.fn().mockResolvedValue(undefined) };
    const log = kyselyConnectivityAlertLog(reporter as unknown as SystemErrorReporter);
    const query = { sql: 'select 1', parameters: [], query: {} } as never;
    log({ level: 'error', error: withCode('dup', '23505'), query, queryDurationMillis: 1 });
    log({ level: 'query', query, queryDurationMillis: 1 });
    expect(reporter.report).not.toHaveBeenCalled();
    log({ level: 'error', error: withCode('refused', 'ECONNREFUSED'), query, queryDurationMillis: 1 });
    expect(reporter.report).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'critical', title: 'Postgres unreachable' }),
    );
  });
});

describe('withPgPoolAlerts', () => {
  function setup(connect: () => Promise<string>) {
    const reporter = { report: jest.fn().mockResolvedValue(undefined) };
    const listeners: Array<(error: Error) => void> = [];
    const pool = {
      connect: jest.fn(connect),
      end: jest.fn().mockResolvedValue(undefined),
      on: (_event: 'error', listener: (error: Error) => void) => listeners.push(listener),
    };
    const wrapped = withPgPoolAlerts(pool, reporter as unknown as SystemErrorReporter);
    return { wrapped, reporter, listeners, pool };
  }

  it('reports and re-throws when a connection cannot be acquired', async () => {
    const refused = withCode('connect ECONNREFUSED 127.0.0.1:5432', 'ECONNREFUSED');
    const { wrapped, reporter } = setup(() => Promise.reject(refused));
    await expect(wrapped.connect()).rejects.toBe(refused);
    expect(reporter.report).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'critical', title: 'Postgres unreachable' }),
    );
  });

  it('passes clients and pool shutdown through', async () => {
    const { wrapped, reporter, pool } = setup(() => Promise.resolve('client'));
    await expect(wrapped.connect()).resolves.toBe('client');
    await wrapped.end();
    expect(pool.end).toHaveBeenCalled();
    expect(reporter.report).not.toHaveBeenCalled();
  });

  it('listens for idle client errors', () => {
    const { listeners, reporter } = setup(() => Promise.resolve('client'));
    listeners[0](new Error('Connection terminated unexpectedly'));
    expect(reporter.report).toHaveBeenCalledTimes(1);
  });
});
