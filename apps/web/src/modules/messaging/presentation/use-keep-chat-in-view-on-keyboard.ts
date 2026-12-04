'use client';

import { useEffect, type RefObject } from 'react';

import { MESSAGING_MOBILE_VIEWPORT_QUERY } from './messaging-layout.constants';

/**
 * In-app browsers (Hive Keychain, Android WebViews) shrink the layout viewport when the keyboard
 * opens. When that happens while focus is inside the chat card, scroll the card's bottom (compose
 * bar) into view. Browsers that overlay the keyboard (iOS Safari, Chrome Android) keep
 * `innerHeight`, so this never runs there and their own caret scrolling stays in charge.
 */
export function useKeepChatInViewOnKeyboard(containerRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const mobileQuery = window.matchMedia(MESSAGING_MOBILE_VIEWPORT_QUERY);
    let lastHeight = window.innerHeight;

    const onResize = () => {
      const height = window.innerHeight;
      const shrank = height < lastHeight;
      lastHeight = height;
      if (!shrank || !mobileQuery.matches) {
        return;
      }
      const container = containerRef.current;
      const focused = document.activeElement;
      if (!container || !focused || !container.contains(focused)) {
        return;
      }
      container.scrollIntoView({ block: 'end', behavior: 'instant' });
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [containerRef]);
}
