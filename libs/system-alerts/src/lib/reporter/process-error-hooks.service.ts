import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { SystemErrorReporter } from './system-error-reporter.service';
import { SYSTEM_ALERT_FLUSH_TIMEOUT_MS } from './system-alerts.constants';

type ProcessFailureKind = 'uncaughtException' | 'unhandledRejection';

/**
 * Reports `uncaughtException` / `unhandledRejection` as critical, waits briefly
 * for the alert, then exits with code 1 — the same outcome Node has without a
 * listener, so containers still restart.
 */
@Injectable()
export class ProcessErrorHooksService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ProcessErrorHooksService.name);
  private exiting = false;

  private readonly onUncaughtException = (error: Error): void => {
    this.fail('uncaughtException', error);
  };

  private readonly onUnhandledRejection = (reason: unknown): void => {
    this.fail('unhandledRejection', reason);
  };

  constructor(private readonly reporter: SystemErrorReporter) {}

  onApplicationBootstrap(): void {
    process.on('uncaughtException', this.onUncaughtException);
    process.on('unhandledRejection', this.onUnhandledRejection);
  }

  onModuleDestroy(): void {
    process.off('uncaughtException', this.onUncaughtException);
    process.off('unhandledRejection', this.onUnhandledRejection);
  }

  private fail(kind: ProcessFailureKind, error: unknown): void {
    const message = error instanceof Error ? (error.stack ?? error.message) : String(error);
    this.logger.error(`${kind}: ${message}`);
    if (this.exiting) {
      return;
    }
    this.exiting = true;
    void this.reporter
      .report({
        severity: 'critical',
        category: 'crash',
        title: `Process crashed: ${kind}`,
        error,
      })
      .then(() => this.reporter.flush(SYSTEM_ALERT_FLUSH_TIMEOUT_MS))
      .finally(() => process.exit(1));
  }
}
