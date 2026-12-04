'use client';

import { useEffect, useState, type RefObject } from 'react';

import {
  MESSAGING_KEYBOARD_MIN_HEIGHT_PX,
  MESSAGING_KEYBOARD_SETTLE_MS,
  MESSAGING_MOBILE_VIEWPORT_QUERY,
} from './messaging-layout.constants';

/** Visible area above an overlaid keyboard, in layout-viewport pixels (for `position: fixed`). */
export type ChatKeyboardFit = { top: number; height: number };

function readFit(container: HTMLElement | null, mobile: boolean): ChatKeyboardFit | null {
  const viewport = window.visualViewport;
  const focused = document.activeElement;
  if (!viewport || !mobile || !container || !focused || !container.contains(focused)) {
    return null;
  }
  if (window.innerHeight - viewport.height < MESSAGING_KEYBOARD_MIN_HEIGHT_PX) {
    return null;
  }
  return { top: Math.round(viewport.offsetTop), height: Math.round(viewport.height) };
}

function sameFit(a: ChatKeyboardFit | null, b: ChatKeyboardFit | null): boolean {
  return a === b || (a !== null && b !== null && a.top === b.top && a.height === b.height);
}

/**
 * Browsers that overlay the keyboard (iOS Safari, Chrome Android, the Android Keychain WebView)
 * keep the layout viewport and only shrink the visual one, then pan just far enough to show the
 * caret: the compose bar's bottom edge ends up under the keyboard. While focus is inside the chat
 * on a phone and such a keyboard is up, this returns the visible area so the chat card can be
 * pinned to it (like a chat app: the thread shrinks, the composer sits on the keyboard).
 * In-app browsers that resize the layout viewport (Hive Keychain on iOS) report no gap here: the
 * fixed chat screen's `bottom-0` already follows them.
 *
 * WebViews do not agree on which events follow the keyboard (visual viewport, window, both, or the
 * visual one first and the layout one later), so every one triggers a re-read, and one more read
 * runs after the keyboard animation, so a mid-animation reading never sticks.
 */
export function useFitChatToVisualViewport(
  containerRef: RefObject<HTMLElement | null>,
): ChatKeyboardFit | null {
  const [fit, setFit] = useState<ChatKeyboardFit | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) {
      return;
    }
    const mobileQuery = window.matchMedia(MESSAGING_MOBILE_VIEWPORT_QUERY);
    let frame = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const read = () => {
      const next = readFit(containerRef.current, mobileQuery.matches);
      setFit((current) => (sameFit(current, next) ? current : next));
    };

    const update = () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      // After focusout `activeElement` settles only once the event is done.
      frame = requestAnimationFrame(read);
      settleTimer = setTimeout(read, MESSAGING_KEYBOARD_SETTLE_MS);
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    mobileQuery.addEventListener('change', update);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
      mobileQuery.removeEventListener('change', update);
    };
  }, [containerRef]);

  return fit;
}
