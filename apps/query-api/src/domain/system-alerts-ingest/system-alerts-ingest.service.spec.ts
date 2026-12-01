import type { ConfigService } from '@nestjs/config';
import type { SystemErrorReporter } from '@opden-data-layer/system-alerts';
import { SystemAlertsIngestService } from './system-alerts-ingest.service';
import type { WebErrorReport } from './web-error-report.schema';

describe('SystemAlertsIngestService', () => {
  const report: WebErrorReport = {
    title: 'Web render error /objects/[id]',
    method: 'GET',
    routePath: '/objects/[id]',
    routeType: 'render',
    error: { name: 'TypeError', message: 'x is undefined', stack: 'TypeError\n    at y' },
    digest: '123',
  };

  function setup(token: string | undefined) {
    const reporter = { relay: jest.fn().mockResolvedValue(undefined) };
    const service = new SystemAlertsIngestService(
      { get: () => token } as unknown as ConfigService,
      reporter as unknown as SystemErrorReporter,
    );
    return { service, reporter };
  }

  it('is disabled without a configured token', () => {
    const { service, reporter } = setup(undefined);
    expect(service.ingestWebError('any', report)).toBe('disabled');
    expect(reporter.relay).not.toHaveBeenCalled();
  });

  it('rejects a wrong or missing token', () => {
    const { service, reporter } = setup('secret-token');
    expect(service.ingestWebError('wrong', report)).toBe('unauthorized');
    expect(service.ingestWebError(undefined, report)).toBe('unauthorized');
    expect(reporter.relay).not.toHaveBeenCalled();
  });

  it('relays the error as the web source', () => {
    const { service, reporter } = setup('secret-token');
    expect(service.ingestWebError('secret-token', report)).toBe('accepted');
    const [source, relayed] = reporter.relay.mock.calls[0];
    expect(source).toBe('web');
    expect(relayed).toEqual(
      expect.objectContaining({
        severity: 'error',
        category: 'http',
        title: 'Web render error /objects/[id]',
        context: expect.objectContaining({ route: '/objects/[id]', digest: '123' }),
      }),
    );
    expect(relayed.error).toBeInstanceOf(Error);
    expect((relayed.error as Error).stack).toBe('TypeError\n    at y');
  });
});
