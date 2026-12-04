'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';

import { useModalScrollLock } from '@/shared/presentation/hooks/use-modal-scroll-lock';
import {
  hasOpenPopupIn,
  isTopModal,
  popModal,
  pushModal,
} from '@/shared/presentation/components/modal-shell-focus';

/**
 * Maximized chat: locks page scroll and joins the `ModalShell` stack, so Escape first closes a
 * dialog or popup opened on top of the chat (encrypted send, delete, a menu) and only then restores
 * the chat. The chat stays mounted in place, so the composer draft and the thread scroll survive.
 */
export function useMaximizedChat(
  active: boolean,
  onExit: (() => void) | undefined,
  containerRef: RefObject<HTMLElement | null>,
): void {
  const stackId = useId();
  const onExitRef = useRef(onExit);

  useEffect(() => {
    onExitRef.current = onExit;
  }, [onExit]);

  useModalScrollLock(active);

  useEffect(() => {
    if (!active) {
      return;
    }
    pushModal(stackId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) {
        return;
      }
      if (!isTopModal(stackId) || hasOpenPopupIn(containerRef.current)) {
        return;
      }
      onExitRef.current?.();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      popModal(stackId);
    };
  }, [active, containerRef, stackId]);
}
