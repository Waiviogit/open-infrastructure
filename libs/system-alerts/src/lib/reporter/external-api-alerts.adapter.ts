import { Injectable } from '@nestjs/common';
import type {
  ExternalApiAlerts,
  ExternalApiFailure,
} from '@opden-data-layer/clients';
import { SystemErrorReporter } from './system-error-reporter.service';

/** Binds the clients-lib `EXTERNAL_API_ALERTS` port to the reporter. */
@Injectable()
export class ExternalApiAlertsAdapter implements ExternalApiAlerts {
  constructor(private readonly reporter: SystemErrorReporter) {}

  credentialRejected(failure: ExternalApiFailure): void {
    void this.reporter.report({
      severity: 'critical',
      category: 'external-api',
      title: `${failure.api}: credential rejected (HTTP ${failure.status})`,
      lines: this.lines(failure, 'Check the key, its permissions and the account balance.'),
      context: this.context(failure),
    });
  }

  rateLimited(failure: ExternalApiFailure): void {
    void this.reporter.report({
      severity: 'warn',
      category: 'external-api',
      title: `${failure.api}: rate limited (HTTP ${failure.status})`,
      lines: this.lines(failure, 'Requests are being throttled by the provider.'),
      context: this.context(failure),
    });
  }

  private lines(failure: ExternalApiFailure, hint: string): string[] {
    return failure.detail ? [hint, `Response: ${failure.detail}`] : [hint];
  }

  private context(failure: ExternalApiFailure) {
    return {
      api: failure.api,
      status: failure.status,
      credential: failure.credential,
      operation: failure.operation,
    };
  }
}
