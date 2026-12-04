'use client';

import { useEffect, useState, type RefObject } from 'react';

import {
  MESSAGING_KEYBOARD_MIN_HEIGHT_PX,
  MESSAGING_KEYBOARD_SETTLE_MS,
  MESSAGING_MOBILE_VIEWPORT_QUERY,
} from './messaging-layout.constants';

/** Visible area above an overlaid keyboard, in layout-viewport pixels (for `position: fixed`). */
export type ChatKeyboardFit = { top: number; height: number };

/** Pinch zoom also shrinks the visual viewport; never pin to a zoomed view. */
const MAX_UNZOOMED_SCALE = 1.01;

/**
 * The keyboard is up when either viewport shows it: the visual one is well below the layout one
 * (overlay model), or the layout one is well below its height without the keyboard (resize model).
 * Once it is up, any visual-viewport shortfall is pinned, however small.
 */
function readFit(
  container: HTMLElement | null,
  mobile: boolean,
  fullHeight: number,
): ChatKeyboardFit | null {
  const viewport = window.visualViewport;
  const focused = document.activeElement;
  if (!viewport || !mobile || !container || !focused || !container.contains(focused)) {
    return null;
  }
  if ((viewport.scale ?? 1) > MAX_UNZOOMED_SCALE) {
    return null;
  }
  const overlayGap = window.innerHeight - viewport.height;
  const layoutDrop = fullHeight - window.innerHeight;
  const keyboardUp =
    overlayGap >= MESSAGING_KEYBOARD_MIN_HEIGHT_PX || layoutDrop >= MESSAGING_KEYBOARD_MIN_HEIGHT_PX;
  const top = Math.round(viewport.offsetTop);
  const height = Math.round(viewport.height);
  if (!keyboardUp || (top === 0 && height >= window.innerHeight)) {
    return null;
  }
  return { top, height };
}

function sameFit(a: ChatKeyboardFit | null, b: ChatKeyboardFit | null): boolean {
  return a === b || (a !== null && b !== null && a.top === b.top && a.height === b.height);
}

/**
 * While focus is inside the chat on a phone and the keyboard is up, returns the visible area so the
 * chat card can be pinned to it (like a chat app: the thread shrinks, the composer sits on the
 * keyboard). Two cases need it:
 * - browsers that overlay the keyboard (iOS Safari, Chrome Android) keep the layout viewport and
 *   only shrink the visual one, then pan just far enough to show the caret;
 * - the Android Hive Keychain browser shrinks the layout viewport 25–50px too little, and once
 *   typing starts reports the covered strip as a visual-viewport shortfall (measured on an
 *   Android 13 phone: inner 477, visual 452 or 430).
 * Resize-model browsers that size the layout viewport right (Hive Keychain on iOS) report no
 * shortfall: the fixed chat screen's `bottom-0` already follows them.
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
    // Layout height without the keyboard; a width change (rotation) starts over.
    let fullHeight = window.innerHeight;
    let fullHeightWidth = window.innerWidth;
    let frame = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const read = () => {
      if (window.innerWidth !== fullHeightWidth) {
        fullHeightWidth = window.innerWidth;
        fullHeight = window.innerHeight;
      }
      fullHeight = Math.max(fullHeight, window.innerHeight);
      const next = readFit(containerRef.current, mobileQuery.matches, fullHeight);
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
