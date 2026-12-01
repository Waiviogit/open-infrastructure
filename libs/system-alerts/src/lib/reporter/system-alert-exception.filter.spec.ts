import { BadRequestException, type ArgumentsHost } from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';
import { SystemAlertExceptionFilter } from './system-alert-exception.filter';
import type { SystemErrorReporter } from './system-error-reporter.service';

describe('SystemAlertExceptionFilter', () => {
  const httpAdapter = {
    reply: jest.fn(),
    isHeadersSent: jest.fn().mockReturnValue(false),
    end: jest.fn(),
  };
  const request = {
    method: 'GET',
    originalUrl: '/query/v1/objects/abc?token=secret',
    route: { path: '/query/v1/objects/:id' },
  };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => ({}) }),
    getArgByIndex: () => ({}),
    getArgs: () => [request, {}],
  } as unknown as ArgumentsHost;

  function setup() {
    const reporter = { report: jest.fn().mockResolvedValue(undefined) };
    const filter = new SystemAlertExceptionFilter(
      reporter as unknown as SystemErrorReporter,
      { httpAdapter } as unknown as HttpAdapterHost,
    );
    return { filter, reporter };
  }

  it('reports an unhandled error with the route pattern and no query string', () => {
    const { filter, reporter } = setup();
    filter.catch(new Error('boom'), host);
    expect(reporter.report).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        category: 'http',
        title: 'HTTP 500 GET /query/v1/objects/:id',
      }),
    );
    expect(JSON.stringify(reporter.report.mock.calls[0][0].context)).not.toContain('secret');
    expect(httpAdapter.reply).toHaveBeenCalled();
  });

  it('ignores 4xx', () => {
    const { filter, reporter } = setup();
    filter.catch(new BadRequestException('bad'), host);
    expect(reporter.report).not.toHaveBeenCalled();
    expect(httpAdapter.reply).toHaveBeenCalled();
  });
});
