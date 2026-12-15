'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { moderationSessionStore } from '../../application/moderation-session.store';
import {
  filterVisibleContent,
  isAuthorMutedInSession,
  isContentHiddenInSession,
  type ModeratedContent,
} from '../../domain/moderation-session';

export type ModerationSessionView = {
  isHidden: (author: string, permlink: string) => boolean;
  isAuthorMuted: (author: string) => boolean;
  /** Hidden by the viewer, or written by an account the viewer muted. */
  isBlocked: (author: string, permlink: string) => boolean;
  filterVisible: <T extends ModeratedContent>(items: readonly T[]) => T[];
};

/** What the viewer hid or muted since the page loaded; empty for guests and other accounts. */
export function useModerationSession(viewer: string | null): ModerationSessionView {
  const session = useSyncExternalStore(
    moderationSessionStore.subscribe,
    moderationSessionStore.getSnapshot,
    moderationSessionStore.getServerSnapshot,
  );

  return useMemo(() => {
    const isHidden = (author: string, permlink: string) =>
      isContentHiddenInSession(session, viewer, author, permlink);
    const isAuthorMuted = (author: string) => isAuthorMutedInSession(session, viewer, author);
    return {
      isHidden,
      isAuthorMuted,
      isBlocked: (author, permlink) => isAuthorMuted(author) || isHidden(author, permlink),
      filterVisible: (items) => filterVisibleContent(items, session, viewer),
    };
  }, [session, viewer]);
}
