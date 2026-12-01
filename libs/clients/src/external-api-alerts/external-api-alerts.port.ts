/**
 * Port for reporting failures of OUR credentials on external APIs
 * (an API key rejected, a balance exhausted, a rate limit hit).
 * Clients inject it with `@Optional()`; `SystemAlertsModule` from
 * `@opden-data-layer/system-alerts` binds it. Never pass a credential value — only its name.
 */
export const EXTERNAL_API_ALERTS = Symbol('EXTERNAL_API_ALERTS');

/** Max chars of a provider response kept in `ExternalApiFailure.detail`. */
export const EXTERNAL_API_DETAIL_MAX_CHARS = 200;

export interface ExternalApiFailure {
  /** Short API name, e.g. `openai`, `instacart`, `google-places`. */
  readonly api: string;
  readonly status: number;
  /** Env var name that holds the credential, e.g. `OPENAI_API_KEY`. */
  readonly credential: string;
  /** Endpoint or operation, without query string. */
  readonly operation?: string;
  /** Response body excerpt or error message (no secrets). */
  readonly detail?: string;
}

export interface ExternalApiAlerts {
  /** 401 / 402 / 403 on our own credential: high priority. */
  credentialRejected(failure: ExternalApiFailure): void;
  /** 429 on our own credential. */
  rateLimited(failure: ExternalApiFailure): void;
}

export type OwnCredentialStatusClass = 'rejected' | 'rate-limited' | 'other';

const REJECTED_STATUSES: ReadonlySet<number> = new Set([401, 402, 403]);
const RATE_LIMITED_STATUS = 429;

/** Classifies an HTTP status returned to a request signed with our own credential. */
export function classifyOwnCredentialStatus(
  status: number,
): OwnCredentialStatusClass {
  if (REJECTED_STATUSES.has(status)) {
    return 'rejected';
  }
  if (status === RATE_LIMITED_STATUS) {
    return 'rate-limited';
  }
  return 'other';
}

/**
 * Reports `failure` through `alerts` when its status means our credential was
 * rejected or rate limited. No-op for other statuses or when `alerts` is absent.
 */
export function reportOwnCredentialStatus(
  alerts: ExternalApiAlerts | null | undefined,
  failure: ExternalApiFailure,
): void {
  if (!alerts) {
    return;
  }
  const statusClass = classifyOwnCredentialStatus(failure.status);
  if (statusClass === 'rejected') {
    alerts.credentialRejected(failure);
    return;
  }
  if (statusClass === 'rate-limited') {
    alerts.rateLimited(failure);
  }
}
