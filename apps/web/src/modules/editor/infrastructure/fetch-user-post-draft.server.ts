import 'server-only';

import { cookies } from 'next/headers';

import { env } from '@/config/env';
import { AUTH_ACCESS_COOKIE } from '@/shared/infrastructure/auth/session-cookie';
import { queryApiServiceHeaders } from '@/shared/infrastructure/http/query-api-service-headers.server';

export type EditorDraftLoadResult = {
  draftId: string;
  title: string;
  body: string;
  jsonMetadata: unknown;
  beneficiaries: unknown;
  permlink: string | null;
  /** Set for drafts that edit a published post. */
  parentPermlink: string;
  lastUpdated: number;
};

/**
 * Loads a user post draft from query-api for the editor (same JWT as session cookie).
 * Pass exactly one of `permlink` or `draftId`.
 */
export async function fetchUserPostDraftForEditor(
  author: string,
  options: { permlink: string } | { draftId: string },
): Promise<EditorDraftLoadResult | null> {
  const token = (await cookies()).get(AUTH_ACCESS_COOKIE)?.value;
  if (!token) {
    return null;
  }
  const base = env.QUERY_API_URL.replace(/\/$/, '');
  const q =
    'permlink' in options
      ? `permlink=${encodeURIComponent(options.permlink)}`
      : `draftId=${encodeURIComponent(options.draftId)}`;
  const url = `${base}/query/v1/users/${encodeURIComponent(author)}/drafts?${q}`;
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, ...queryApiServiceHeaders() },
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      draftId?: unknown;
      title?: unknown;
      body?: unknown;
      jsonMetadata?: unknown;
      beneficiaries?: unknown;
      permlink?: unknown;
      parentPermlink?: unknown;
      lastUpdated?: unknown;
    };
    const draftId = typeof data.draftId === 'string' ? data.draftId : '';
    if (!draftId) {
      return null;
    }
    const title = typeof data.title === 'string' ? data.title : '';
    const body = typeof data.body === 'string' ? data.body : '';
    const permlink =
      data.permlink === null
        ? null
        : typeof data.permlink === 'string'
          ? data.permlink
          : null;
    const parentPermlink =
      typeof data.parentPermlink === 'string' ? data.parentPermlink : '';
    const lastUpdated =
      typeof data.lastUpdated === 'number' ? data.lastUpdated : 0;
    const jsonMetadata =
      data.jsonMetadata !== undefined ? data.jsonMetadata : null;
    const beneficiaries =
      data.beneficiaries !== undefined ? data.beneficiaries : null;
    return {
      draftId,
      title,
      body,
      jsonMetadata,
      beneficiaries,
      permlink,
      parentPermlink,
      lastUpdated,
    };
  } catch {
    return null;
  }
}
