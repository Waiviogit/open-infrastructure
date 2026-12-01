import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SystemAlert } from '../contract/system-alert';
import {
  buildSystemAlert,
  type SystemErrorReport,
} from './build-system-alert';
import { readRuntimeContext } from './runtime-context';
import type { SystemAlertSink } from './system-alert-sink';
import { SystemAlertThrottle } from './system-alert-throttle';
import {
  SYSTEM_ALERT_SINK,
  SYSTEM_ALERTS_OPTIONS,
  type SystemAlertsModuleOptions,
} from './system-alerts.constants';

/**
 * The one entry point for operator alerts. It does not know where alerts go
 * (that is the {@link SystemAlertSink}); it builds the alert, throttles repeats
 * by fingerprint and never throws, so alerting can never break the caller.
 */
@Injectable()
export class SystemErrorReporter {
  private readonly logger = new Logger(SystemErrorReporter.name);
  private readonly runtimeContext = readRuntimeContext();
  private readonly pending = new Set<Promise<void>>();

  constructor(
    @Inject(SYSTEM_ALERTS_OPTIONS)
    private readonly options: SystemAlertsModuleOptions,
    @Inject(SYSTEM_ALERT_SINK) private readonly sink: SystemAlertSink,
    private readonly throttle: SystemAlertThrottle,
  ) {}

  get source(): string {
    return this.options.source;
  }

  /** Builds, throttles and sends. Resolves when done; never rejects. */
  report(report: SystemErrorReport): Promise<void> {
    return this.track(this.deliver(this.options.source, report));
  }

  /**
   * Same as {@link report} but on behalf of another producer that cannot reach
   * Redis itself (the web app through the query-api ingest endpoint).
   */
  relay(source: string, report: SystemErrorReport): Promise<void> {
    return this.track(this.deliver(source, report));
  }

  /** Waits for in-flight alerts, at most `timeoutMs`. Used before the process exits. */
  async flush(timeoutMs: number): Promise<void> {
    if (this.pending.size === 0) {
      return;
    }
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    });
    await Promise.race([Promise.allSettled([...this.pending]), timeout]);
    clearTimeout(timer);
  }

  private track(promise: Promise<void>): Promise<void> {
    this.pending.add(promise);
    void promise.finally(() => this.pending.delete(promise));
    return promise;
  }

  private async deliver(
    source: string,
    report: SystemErrorReport,
  ): Promise<void> {
    let alert: SystemAlert | null = null;
    try {
      alert = buildSystemAlert({
        source,
        report,
        runtimeContext: this.runtimeContext,
      });
      const decision = await this.throttle.admit(alert.fingerprint ?? alert.title);
      if (!decision.send) {
        return;
      }
      await this.sink.send(
        decision.repeatCount > 0
          ? { ...alert, repeatCount: decision.repeatCount }
          : alert,
      );
    } catch (e) {
      this.logger.error(
        `System alert not delivered (${alert?.title ?? report.title}): ${(e as Error).message}`,
      );
    }
  }
}
