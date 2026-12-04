'use client';

import { useRef, type ReactNode } from 'react';

import {
  MESSAGING_CENTER_VIEWPORT_SHELL_CLASS,
  MESSAGING_LAYOUT_CARD_CLASS,
  MESSAGING_MAXIMIZED_CARD_CLASS,
  MESSAGING_MAXIMIZED_SHELL_CLASS,
} from './messaging-layout.constants';
import { useKeepChatInViewOnKeyboard } from './use-keep-chat-in-view-on-keyboard';
import { useMaximizedChat } from './use-maximized-chat';
import { useScrollChatIntoViewOnOpen } from './use-scroll-chat-into-view-on-open';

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
  const chatHiddenOnMobile = Boolean(list) && mobileView === 'list';
  const listHiddenOnDesktop = listDesktopHidden && !maximized;
  const shellRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useScrollChatIntoViewOnOpen(shellRef, !chatHiddenOnMobile && !maximized);
  useKeepChatInViewOnKeyboard(cardRef);
  useMaximizedChat(maximized, onExitMaximized, shellRef);

  return (
    <div
      ref={shellRef}
      className={maximized ? MESSAGING_MAXIMIZED_SHELL_CLASS : MESSAGING_CENTER_VIEWPORT_SHELL_CLASS}
    >
      <div
        ref={cardRef}
        className={maximized ? MESSAGING_MAXIMIZED_CARD_CLASS : MESSAGING_LAYOUT_CARD_CLASS}
      >
      {list ? (
        <div
          className={[
            'flex min-h-0 w-full min-w-0 shrink-0 flex-col',
            listHiddenOnDesktop ? 'lg:hidden' : 'lg:block lg:w-[17.5rem] lg:border-r lg:border-border',
            listVisibleOnMobile ? 'block' : 'hidden',
          ].join(' ')}
        >
          {list}
        </div>
      ) : null}
      <div
        className={[
          'flex min-h-0 min-w-0 flex-1 flex-col',
          chatHiddenOnMobile ? 'hidden lg:flex' : 'flex',
        ].join(' ')}
      >
        {chat}
      </div>
      {about ? (
        <div className="hidden min-h-0 min-w-0 shrink-0 xl:block xl:w-[20rem]">{about}</div>
      ) : null}
      </div>
    </div>
  );
}
