import { buildSystemAlert } from './build-system-alert';
import { normalizeError } from './normalize-error';
import { computeAlertFingerprint } from './alert-fingerprint';
import { SYSTEM_ALERT_MAX_STACK_CHARS } from './system-alerts.constants';

describe('buildSystemAlert', () => {
  const now = new Date('2026-12-01T10:00:00.000Z');

  it('merges runtime context, drops empty values and stringifies the rest', () => {
    const alert = buildSystemAlert({
      source: 'query-api',
      runtimeContext: { env: 'staging' },
      now,
      report: {
        severity: 'critical',
        category: 'external-api',
        title: 'openai: credential rejected (HTTP 401)',
        context: { status: 401, credential: 'OPENAI_API_KEY', operation: undefined },
      },
    });
    expect(alert.context).toEqual({
      env: 'staging',
      status: '401',
      credential: 'OPENAI_API_KEY',
    });
    expect(alert.occurredAt).toBe('2026-12-01T10:00:00.000Z');
    expect(alert.fingerprint).toMatch(/^[0-9a-f]{40}$/);
  });

  it('gives the same fingerprint for the same failure with a different message', () => {
    const throwAt = (message: string) => {
      try {
        throw new Error(message);
      } catch (e) {
        return normalizeError(e);
      }
    };
    const fp = (message: string) =>
      computeAlertFingerprint({
        source: 'chain-indexer',
        category: 'job',
        title: 'Block failed',
        error: { ...throwAt(message), stack: throwAt('same').stack },
      });
    expect(fp('block 1')).toBe(fp('block 2'));
  });

  it('separates fingerprints by source and explicit key', () => {
    const input = { category: 'infra', title: 'Postgres unreachable' };
    expect(computeAlertFingerprint({ ...input, source: 'a' })).not.toBe(
      computeAlertFingerprint({ ...input, source: 'b' }),
    );
    expect(
      computeAlertFingerprint({ ...input, source: 'a', fingerprintKey: 'k1' }),
    ).not.toBe(computeAlertFingerprint({ ...input, source: 'a', fingerprintKey: 'k2' }));
  });
});

describe('normalizeError', () => {
  it('keeps name, message and stack with causes', () => {
    const cause = new TypeError('inner');
    cause.stack = 'TypeError: inner\n    at inner (inner.ts:1:1)';
    const error = Object.assign(new Error('outer'), { cause });
    error.stack = 'Error: outer\n    at outer (outer.ts:1:1)';
    const normalized = normalizeError(error);
    expect(normalized.name).toBe('Error');
    expect(normalized.message).toBe('outer');
    expect(normalized.stack).toContain('Caused by: TypeError: inner');
  });

  it('bounds the stack size', () => {
    const error = new Error('x');
    error.stack = 'y'.repeat(SYSTEM_ALERT_MAX_STACK_CHARS * 2);
    expect(normalizeError(error).stack?.length).toBe(SYSTEM_ALERT_MAX_STACK_CHARS);
  });

  it('describes non-Error values', () => {
    expect(normalizeError('plain')).toEqual({ name: 'NonError', message: 'plain' });
    expect(normalizeError({ code: 1 })).toEqual({ name: 'NonError', message: '{"code":1}' });
  });
});
