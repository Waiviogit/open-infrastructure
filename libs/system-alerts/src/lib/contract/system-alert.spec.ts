import { systemAlertSchema, type SystemAlert } from './system-alert';

/**
 * Same payload as the contract fixture in open-data-layer-specialists
 * (`@odl-private/system-alerts`). Keep both in sync.
 */
const CONTRACT_FIXTURE: SystemAlert = {
  source: 'query-api',
  severity: 'critical',
  category: 'external-api',
  title: 'openai: credential rejected (HTTP 401)',
  lines: ['Check the key, its permissions and the account balance.'],
  occurredAt: '2026-12-01T10:00:00.000Z',
  fingerprint: 'a1b2c3',
  error: { name: 'Error', message: 'Unauthorized', stack: 'Error: Unauthorized\n    at x (y.ts:1:1)' },
  context: { env: 'production', api: 'openai', credential: 'OPENAI_API_KEY' },
  repeatCount: 3,
};

describe('system alert contract', () => {
  const legacy = {
    source: 'scheduler',
    severity: 'warn',
    title: 'System health warnings',
    lines: ['line one'],
    occurredAt: '2026-01-01T00:00:00.000Z',
  };

  it('accepts the v1 payload scheduler already publishes', () => {
    expect(systemAlertSchema.safeParse(legacy).success).toBe(true);
  });

  it('accepts the full v2 payload', () => {
    expect(systemAlertSchema.safeParse(CONTRACT_FIXTURE).success).toBe(true);
  });

  it('rejects empty source', () => {
    expect(systemAlertSchema.safeParse({ ...legacy, source: '' }).success).toBe(false);
  });

  it('rejects unknown severity and category', () => {
    expect(systemAlertSchema.safeParse({ ...legacy, severity: 'fatal' }).success).toBe(false);
    expect(systemAlertSchema.safeParse({ ...legacy, category: 'misc' }).success).toBe(false);
  });

  it('rejects non-string context values', () => {
    expect(
      systemAlertSchema.safeParse({ ...legacy, context: { status: 401 } }).success,
    ).toBe(false);
  });
});
