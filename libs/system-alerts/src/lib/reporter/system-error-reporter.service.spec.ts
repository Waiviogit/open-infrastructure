import type { SystemAlert } from '../contract/system-alert';
import type { SystemAlertThrottle } from './system-alert-throttle';
import { SystemErrorReporter } from './system-error-reporter.service';

describe('SystemErrorReporter', () => {
  const report = {
    severity: 'critical' as const,
    category: 'infra' as const,
    title: 'Postgres unreachable',
    error: new Error('ECONNREFUSED'),
  };

  function setup(admit: { send: boolean; repeatCount: number }, send = jest.fn()) {
    const throttle = { admit: jest.fn().mockResolvedValue(admit) };
    const reporter = new SystemErrorReporter(
      { source: 'query-api' },
      { send },
      throttle as unknown as SystemAlertThrottle,
    );
    return { reporter, send, throttle };
  }

  it('sends an admitted alert with source, error and repeat count', async () => {
    const { reporter, send } = setup({ send: true, repeatCount: 4 });
    await reporter.report(report);
    const alert = send.mock.calls[0][0] as SystemAlert;
    expect(alert.source).toBe('query-api');
    expect(alert.error?.message).toBe('ECONNREFUSED');
    expect(alert.error?.stack).toContain('ECONNREFUSED');
    expect(alert.repeatCount).toBe(4);
  });

  it('does not send a throttled alert', async () => {
    const { reporter, send } = setup({ send: false, repeatCount: 0 });
    await reporter.report(report);
    expect(send).not.toHaveBeenCalled();
  });

  it('never rejects when the sink fails', async () => {
    const { reporter } = setup(
      { send: true, repeatCount: 0 },
      jest.fn().mockRejectedValue(new Error('redis down')),
    );
    await expect(reporter.report(report)).resolves.toBeUndefined();
  });

  it('relays on behalf of another source', async () => {
    const { reporter, send } = setup({ send: true, repeatCount: 0 });
    await reporter.relay('web', report);
    expect((send.mock.calls[0][0] as SystemAlert).source).toBe('web');
  });

  it('flush waits for in-flight alerts', async () => {
    let release: () => void = () => undefined;
    const send = jest.fn(
      () => new Promise<void>((resolve) => { release = resolve; }),
    );
    const { reporter } = setup({ send: true, repeatCount: 0 }, send);
    void reporter.report(report);
    const flushed = reporter.flush(1000);
    await new Promise((r) => setImmediate(r));
    release();
    await expect(flushed).resolves.toBeUndefined();
  });
});
