'use client';

import { useEffect, type RefObject } from 'react';

import { isScrollRestorePending } from '@/shared/presentation/navigation/scroll-memory';

import { MESSAGING_MOBILE_VIEWPORT_QUERY } from './messaging-layout.constants';

/**
 * Below `lg` the chat card fills the space under the sticky header. When a chat opens (first render
 * with a thread, or the mobile list switching to a thread), scroll the page past the profile hero
 * so the whole card, compose bar included, is on screen. The shell's `scroll-margin-top` keeps it
 * under the header. A pending history restore (Back to this page) is left alone.
 */
export function useScrollChatIntoViewOnOpen(
  shellRef: RefObject<HTMLElement | null>,
  chatOpen: boolean,
): void {
  useEffect(() => {
    if (!chatOpen || isScrollRestorePending()) {
      return;
    }
    if (!window.matchMedia(MESSAGING_MOBILE_VIEWPORT_QUERY).matches) {
      return;
    }
    shellRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [chatOpen, shellRef]);
}
