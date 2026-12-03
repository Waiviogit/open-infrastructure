import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

import {
  applySessionTokensToResponse,
  fetchSessionTokenPairFromAuthApi,
} from '@/shared/infrastructure/auth/refresh-session';
import { AUTH_REFRESH_COOKIE } from '@/shared/infrastructure/auth/session-cookie';

const UNAUTHORIZED_STATUS = 401;
const SERVICE_UNAVAILABLE_STATUS = 503;

async function readRefreshToken(req: Request): Promise<string | null> {
  try {
    const body = (await req.json()) as { refreshToken?: unknown };
    if (typeof body?.refreshToken === 'string' && body.refreshToken.trim()) {
      return body.refreshToken.trim();
    }
  } catch {
    // Empty or non-JSON body: fall back to the session cookie.
  }
  return (await cookies()).get(AUTH_REFRESH_COOKIE)?.value?.trim() || null;
}

/**
 * Manual refresh. Shares the proxy's coalesced rotation, so it never revokes the token a
 * concurrent page request is about to present.
 */
export async function POST(req: Request) {
  const refreshToken = await readRefreshToken(req);
  if (!refreshToken) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: UNAUTHORIZED_STATUS });
  }

  const result = await fetchSessionTokenPairFromAuthApi(
    refreshToken,
    req.headers.get('user-agent'),
  );
  if (result.status === 'unavailable') {
    return NextResponse.json(
      { message: 'Auth service unavailable' },
      { status: SERVICE_UNAVAILABLE_STATUS },
    );
  }
  if (result.status === 'auth_failed') {
    return NextResponse.json({ message: 'Unauthorized' }, { status: UNAUTHORIZED_STATUS });
  }

  const out = NextResponse.json({ user: result.tokens.user }, { status: 200 });
  applySessionTokensToResponse(out, result.tokens);
  return out;
}
