import 'server-only';

import { cookies } from 'next/headers';

import { fail, ok, type Result } from '@/shared/domain/result';
import { AUTH_ACCESS_COOKIE } from '@/shared/infrastructure/auth/session-cookie';

const HTTP_NO_CONTENT = 204;

export type AuthedFetchError =
  | { code: 'unauthorized' }
  /** `apiCode` is the error body's `code` field when the backend sends one (e.g. `API_KEYS_LIMIT_REACHED`). */
  | { code: 'http_error'; status: number; apiCode?: string }
  | { code: 'network' };

async function readJson(res: Response): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await res.json() };
  } catch {
    return { ok: false };
  }
}

function errorBodyCode(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) {
    return undefined;
  }
  const code = (body as { code: unknown }).code;
  return typeof code === 'string' && code !== '' ? code : undefined;
}

/**
 * Fetch to one of our backends with the signed-in user's access token (from the cookie).
 * No Next.js HTTP cache. Never throws: network failures and malformed JSON bodies come
 * back as typed errors. `serviceHeaders` win over `init.headers`.
 */
export async function authedJsonFetch<T>(
  url: string,
  init: RequestInit | undefined,
  serviceHeaders: Record<string, string> = {},
): Promise<Result<T, AuthedFetchError>> {
  const token = (await cookies()).get(AUTH_ACCESS_COOKIE)?.value;
  if (!token) {
    return fail({ code: 'unauthorized' });
  }
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
        ...serviceHeaders,
      },
    });
  } catch {
    return fail({ code: 'network' });
  }
  if (res.status === HTTP_NO_CONTENT) {
    return ok(undefined as T);
  }
  if (!res.ok) {
    const body = await readJson(res);
    const apiCode = body.ok ? errorBodyCode(body.value) : undefined;
    return fail({
      code: 'http_error',
      status: res.status,
      ...(apiCode ? { apiCode } : {}),
    });
  }
  const body = await readJson(res);
  if (!body.ok) {
    return fail({ code: 'http_error', status: res.status });
  }
  return ok(body.value as T);
}
