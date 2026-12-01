import type {
  SystemAlert,
  SystemAlertCategory,
  SystemAlertSeverity,
} from '../contract/system-alert';
import { computeAlertFingerprint } from './alert-fingerprint';
import { normalizeError } from './normalize-error';

export type SystemAlertContextValue = string | number | boolean | null | undefined;

/** What a caller reports. Keep `title` stable; put ids and values in `lines` / `context`. */
export interface SystemErrorReport {
  readonly severity: SystemAlertSeverity;
  readonly category: SystemAlertCategory;
  readonly title: string;
  readonly lines?: readonly string[];
  readonly error?: unknown;
  /** Never put secret values here; credential NAMES only. */
  readonly context?: Readonly<Record<string, SystemAlertContextValue>>;
  /** Overrides the default throttle identity (title + error class + first frame). */
  readonly fingerprintKey?: string;
}

export interface BuildSystemAlertParams {
  readonly source: string;
  readonly report: SystemErrorReport;
  readonly runtimeContext: Readonly<Record<string, string>>;
  readonly now?: Date;
}

function stringifyContext(
  context: Readonly<Record<string, SystemAlertContextValue>> | undefined,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(context ?? {})) {
    if (value !== null && value !== undefined && value !== '') {
      result[key] = String(value);
    }
  }
  return result;
}

export function buildSystemAlert(params: BuildSystemAlertParams): SystemAlert {
  const { source, report } = params;
  const error = report.error === undefined ? undefined : normalizeError(report.error);
  const fingerprint = computeAlertFingerprint({
    source,
    category: report.category,
    title: report.title,
    error,
    fingerprintKey: report.fingerprintKey,
  });
  const context = {
    ...params.runtimeContext,
    ...stringifyContext(report.context),
  };
  return {
    source,
    severity: report.severity,
    category: report.category,
    title: report.title,
    lines: [...(report.lines ?? [])],
    occurredAt: (params.now ?? new Date()).toISOString(),
    fingerprint,
    ...(error ? { error } : {}),
    ...(Object.keys(context).length > 0 ? { context } : {}),
  };
}
