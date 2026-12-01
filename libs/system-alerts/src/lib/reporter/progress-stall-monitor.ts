import type { SystemErrorReporter } from './system-error-reporter.service';

const MS_PER_SECOND = 1000;

export interface ProgressStallMonitorOptions {
  /** Absent in contexts without `SystemAlertsModule` (tests, scripts): monitor is inert. */
  readonly reporter: SystemErrorReporter | null | undefined;
  /** Stable alert title, e.g. `Hive block loop stalled`. */
  readonly title: string;
  readonly stallAfterMs: number;
  readonly now?: () => number;
}

/**
 * For endless loops that retry forever (block parsers, stream consumers):
 * call `progressed()` on success and `failed()` on each failure. Once no
 * progress has been made for `stallAfterMs`, every failure reports a
 * `stuck-loop` alert; the reporter's throttle turns that into one alert per window.
 */
export class ProgressStallMonitor {
  private readonly now: () => number;
  private lastProgressMs: number;

  constructor(private readonly options: ProgressStallMonitorOptions) {
    this.now = options.now ?? Date.now;
    this.lastProgressMs = this.now();
  }

  progressed(): void {
    this.lastProgressMs = this.now();
  }

  failed(error: unknown, lines: readonly string[] = []): void {
    const stalledMs = this.now() - this.lastProgressMs;
    if (!this.options.reporter || stalledMs < this.options.stallAfterMs) {
      return;
    }
    void this.options.reporter.report({
      severity: 'error',
      category: 'stuck-loop',
      title: this.options.title,
      lines: [`No progress for ${Math.round(stalledMs / MS_PER_SECOND)}s.`, ...lines],
      error,
    });
  }
}
