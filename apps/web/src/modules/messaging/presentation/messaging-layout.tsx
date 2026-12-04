'use client';

import { useRef, type CSSProperties, type ReactNode } from 'react';

import {
  MESSAGING_CHAT_SHELL_CLASS,
  MESSAGING_EDGE_CARD_CLASS,
  MESSAGING_KEYBOARD_FIT_CARD_CLASS,
  MESSAGING_LAYOUT_CARD_CLASS,
  MESSAGING_MAXIMIZED_SHELL_CLASS,
  MESSAGING_TOP_OFFSET_VAR,
  MESSAGING_VIEWPORT_SHELL_CLASS,
} from './messaging-layout.constants';
import { KeyboardDebugPanel } from './keyboard-debug-panel';
import { useFillViewportBelow } from './use-fill-viewport-below';
import { useFitChatToVisualViewport } from './use-fit-chat-to-visual-viewport';
import { useMaximizedChat } from './use-maximized-chat';

export type MessagingLayoutProps = {
  list?: ReactNode;
  chat: ReactNode;
  about?: ReactNode;
  mobileView?: 'list' | 'chat';
  /** When true, list is omitted on lg+ (rendered in profile left column). */
  listDesktopHidden?: boolean;
  /** Chat covers the whole viewport; on lg+ the list shows beside it even when `listDesktopHidden`. */
  maximized?: boolean;
  /** Escape while maximized (no dialog or popup open on top). */
  onExitMaximized?: () => void;
};

/**
 * Profile inbox. Phones show one screen at a time: the chat list under the profile tabs, or the
 * open chat as a fixed screen under the site header. `lg` and up: list (or the profile rail), chat
 * and about side by side.
 */
export function MessagingLayout({
  list,
  chat,
  about,
  mobileView = 'list',
  listDesktopHidden = false,
  maximized = false,
  onExitMaximized,
}: MessagingLayoutProps) {
  const listVisibleOnMobile = Boolean(list) && mobileView === 'list';
  const listHiddenOnDesktop = listDesktopHidden && !maximized;
  const shellRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useMaximizedChat(maximized, onExitMaximized, shellRef);
  const listTopOffset = useFillViewportBelow(
    shellRef,
    listVisibleOnMobile && !maximized,
  );
  const keyboardFit = useFitChatToVisualViewport(cardRef);

  return (
    <>
      <div
        ref={shellRef}
        className={shellClass(maximized, listVisibleOnMobile)}
        style={
          listTopOffset === null
            ? undefined
            : ({
                [MESSAGING_TOP_OFFSET_VAR]: `${listTopOffset}px`,
              } as CSSProperties)
        }
      >
        <div
          ref={cardRef}
          className={cardClass(
            maximized,
            listVisibleOnMobile,
            keyboardFit !== null,
          )}
          style={
            keyboardFit
              ? { top: keyboardFit.top, height: keyboardFit.height }
              : undefined
          }
        >
          {list ? (
            <div
              className={[
                'flex min-h-0 w-full min-w-0 shrink-0 flex-col',
                listHiddenOnDesktop
                  ? 'lg:hidden'
                  : 'lg:block lg:w-[17.5rem] lg:border-r lg:border-border',
                listVisibleOnMobile ? 'block' : 'hidden',
              ].join(' ')}
            >
              {list}
            </div>
          ) : null}
          <div
            className={[
              'flex min-h-0 min-w-0 flex-1 flex-col',
              listVisibleOnMobile ? 'hidden lg:flex' : 'flex',
            ].join(' ')}
          >
            {chat}
          </div>
          {about ? (
            <div className="hidden min-h-0 min-w-0 shrink-0 xl:block xl:w-[20rem]">
              {about}
            </div>
          ) : null}
        </div>
      </div>
      <KeyboardDebugPanel cardRef={cardRef} fit={keyboardFit} />
    </>
  );
}

function shellClass(maximized: boolean, listVisibleOnMobile: boolean): string {
  if (maximized) {
    return MESSAGING_MAXIMIZED_SHELL_CLASS;
  }
  return listVisibleOnMobile
    ? MESSAGING_VIEWPORT_SHELL_CLASS
    : MESSAGING_CHAT_SHELL_CLASS;
}

function cardClass(
  maximized: boolean,
  listVisibleOnMobile: boolean,
  keyboardUp: boolean,
): string {
  if (keyboardUp) {
    return MESSAGING_KEYBOARD_FIT_CARD_CLASS;
  }
  return maximized || !listVisibleOnMobile
    ? MESSAGING_EDGE_CARD_CLASS
    : MESSAGING_LAYOUT_CARD_CLASS;
}
