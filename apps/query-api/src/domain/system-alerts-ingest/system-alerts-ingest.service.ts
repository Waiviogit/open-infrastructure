import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SystemErrorReporter } from '@opden-data-layer/system-alerts';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { WebErrorReport } from './web-error-report.schema';

/** Producer name the web app's alerts carry (Nx project name). */
export const WEB_SYSTEM_ALERT_SOURCE = 'web';

export type WebErrorIngestResult = 'accepted' | 'disabled' | 'unauthorized';

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/**
 * Relays server errors of `apps/web` (which has no Redis) into the system alerts
 * stream. Guarded by the shared `SYSTEM_ALERTS_INGEST_TOKEN`; without it the
 * endpoint is disabled.
 */
@Injectable()
export class SystemAlertsIngestService {
  constructor(
    private readonly config: ConfigService,
    private readonly reporter: SystemErrorReporter,
  ) {}

  ingestWebError(
    token: string | undefined,
    report: WebErrorReport,
  ): WebErrorIngestResult {
    const expected = this.config.get<string>('systemAlerts.ingestToken');
    if (!expected) {
      return 'disabled';
    }
    if (!token || !timingSafeEqual(sha256(token), sha256(expected))) {
      return 'unauthorized';
    }
    const error = Object.assign(new Error(report.error.message), {
      name: report.error.name,
      stack: report.error.stack,
    });
    void this.reporter.relay(WEB_SYSTEM_ALERT_SOURCE, {
      severity: 'error',
      category: 'http',
      title: report.title,
      error,
      context: {
        method: report.method,
        route: report.routePath,
        routeType: report.routeType,
        digest: report.digest,
      },
    });
    return 'accepted';
  }
}
