import 'server-only';

import { env } from '@/config/env';

import { queryApiServiceHeaders } from '../http/query-api-service-headers.server';
import { safeFetch } from '../http/safe-fetch.server';

/** One relay per route + error class per window; query-api throttles across instances. */
const RELAY_THROTTLE_MS = 60_000;
const RELAY_THROTTLE_MAX_ENTRIES = 500;
const RELAY_TIMEOUT_MS = 3_000;
const MAX_MESSAGE_CHARS = 2000;
const MAX_STACK_CHARS = 6000;
const MAX_ROUTE_CHARS = 300;
const MAX_ERROR_NAME_CHARS = 100;
const MAX_DIGEST_CHARS = 100;
const INGEST_PATH = '/query/v1/internal/system-alerts';
const TOKEN_HEADER = 'x-system-alerts-token';

/**
 * Next throws these while validating the `Next-Router-State-Tree` request header
 * (`parseAndValidateFlightRouterState`). Our router always sends a valid tree, so they come
 * from crafted requests (scanners replaying a header from another Next version): client
 * input, not a server failure, so no alert.
 */
const CLIENT_INPUT_ERROR_MESSAGES: ReadonlySet<string> = new Set([
  'The router state header was sent but could not be parsed.',
  'The router state header was too large.',
  'Multiple router state headers were sent. This is not allowed.',
]);

export type WebRouteType = 'render' | 'route' | 'action' | 'proxy';

export interface WebRequestErrorInput {
  readonly error: unknown;
  readonly method: string;
  readonly routePath: string;
  readonly routeType: WebRouteType;
}

const lastRelayedAt = new Map<string, number>();

function clip(text: string, max: number): string {
  return text.length <= max ? text : text.slice(0, max);
}

function describeError(error: unknown): { name: string; message: string; stack?: string; digest?: string } {
  const digest =
    typeof error === 'object' && error !== null && 'digest' in error
      ? clip(String((error as { digest: unknown }).digest), MAX_DIGEST_CHARS)
      : undefined;
  if (error instanceof Error) {
    return {
      name: clip(error.name || 'Error', MAX_ERROR_NAME_CHARS),
      message: clip(error.message, MAX_MESSAGE_CHARS),
      stack: error.stack ? clip(error.stack, MAX_STACK_CHARS) : undefined,
      digest,
    };
  }
  return { name: 'NonError', message: clip(String(error), MAX_MESSAGE_CHARS), digest };
}

function admit(key: string, now: number): boolean {
  const last = lastRelayedAt.get(key);
  if (last !== undefined && now - last < RELAY_THROTTLE_MS) {
    return false;
  }
  if (lastRelayedAt.size >= RELAY_THROTTLE_MAX_ENTRIES) {
    lastRelayedAt.clear();
  }
  lastRelayedAt.set(key, now);
  return true;
}

/**
 * Relays a server error captured by `onRequestError` to query-api, which turns
 * it into an operator alert (the web app has no Redis). Never throws.
 * @see docs/spec/system-alerts.md
 */
export async function reportRequestError(input: WebRequestErrorInput): Promise<void> {
  const token = env.SYSTEM_ALERTS_INGEST_TOKEN;
  if (!token) {
    return;
  }
  const error = describeError(input.error);
  if (CLIENT_INPUT_ERROR_MESSAGES.has(error.message)) {
    return;
  }
  const routePath = clip(input.routePath, MAX_ROUTE_CHARS);
  if (!admit(`${routePath}|${error.name}`, Date.now())) {
    return;
  }
  const result = await safeFetch(`${env.QUERY_API_URL}${INGEST_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      [TOKEN_HEADER]: token,
      ...queryApiServiceHeaders(),
    },
    body: JSON.stringify({
      title: `Web ${input.routeType} error ${routePath}`,
      method: input.method,
      routePath,
      routeType: input.routeType,
      error: { name: error.name, message: error.message, stack: error.stack },
      digest: error.digest,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
  });
  if (!result.ok || !result.response.ok) {
    console.error(
      `[system-alerts] relay failed: ${result.ok ? `HTTP ${result.response.status}` : result.failure}`,
    );
  }
}
