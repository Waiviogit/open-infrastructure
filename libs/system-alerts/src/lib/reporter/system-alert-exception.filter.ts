import {
  type ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type INestApplication,
} from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import { SystemErrorReporter } from './system-error-reporter.service';

interface HttpRequestLike {
  method?: string;
  url?: string;
  originalUrl?: string;
  route?: { path?: string };
}

function routeOf(request: HttpRequestLike): string {
  const pattern = request.route?.path;
  if (pattern) {
    return pattern;
  }
  const url = request.originalUrl ?? request.url ?? '';
  return url.split('?')[0] ?? '';
}

/**
 * Reports unhandled HTTP errors (non-HttpException or status >= 500) and then
 * delegates to Nest's default handling, so responses do not change. Only the
 * method and route pattern are sent: no query string, headers or body.
 */
@Catch()
export class SystemAlertExceptionFilter extends BaseExceptionFilter {
  constructor(
    private readonly reporter: SystemErrorReporter,
    httpAdapterHost: HttpAdapterHost,
  ) {
    super(httpAdapterHost.httpAdapter);
  }

  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() === 'http') {
      this.reportIfServerError(exception, host);
    }
    super.catch(exception, host);
  }

  private reportIfServerError(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    if (status < HttpStatus.INTERNAL_SERVER_ERROR) {
      return;
    }
    const request = host.switchToHttp().getRequest<HttpRequestLike>();
    const method = request.method ?? 'UNKNOWN';
    const route = routeOf(request);
    void this.reporter.report({
      severity: 'error',
      category: 'http',
      title: `HTTP ${status} ${method} ${route}`,
      error: exception,
      context: { method, route, status },
    });
  }
}

/** Registers {@link SystemAlertExceptionFilter} for HTTP. Call in `main.ts` of HTTP apps. */
export function useSystemAlertExceptionFilter(app: INestApplication): void {
  app.useGlobalFilters(
    new SystemAlertExceptionFilter(
      app.get(SystemErrorReporter),
      app.get(HttpAdapterHost),
    ),
  );
}
