'use client';

import { useCallback, useState } from 'react';

import {
  useModerationBroadcast,
  type ModerationBroadcastOptions,
} from './use-moderation-broadcast';
import { useModerationSession } from './use-moderation-session';

export type ContentModerationTarget = { author: string; permlink: string };

export type ContentModerationControls = {
  pending: boolean;
  error: string | null;
  /** The viewer hid this content in the current session. */
  hidden: boolean;
  /** The viewer muted the author in the current session. */
  authorMuted: boolean;
  hide: () => void;
  muteConfirmOpen: boolean;
  /** Opens the confirmation; nothing is broadcast before {@link confirmMute}. */
  requestMute: () => void;
  cancelMute: () => void;
  confirmMute: () => void;
};

/** "Hide" and "Mute @author" of one post, comment or thread for the signed-in viewer. */
export function useContentModeration(
  target: ContentModerationTarget,
  currentUsername: string | null,
  options?: ModerationBroadcastOptions,
): ContentModerationControls {
  const { author, permlink } = target;
  const { pending, error, run } = useModerationBroadcast(currentUsername, options);
  const session = useModerationSession(currentUsername);
  const [muteConfirmOpen, setMuteConfirmOpen] = useState(false);

  const hide = useCallback(() => {
    void run({ kind: 'hide', author, permlink });
  }, [author, permlink, run]);

  const requestMute = useCallback(() => setMuteConfirmOpen(true), []);
  const cancelMute = useCallback(() => setMuteConfirmOpen(false), []);
  const confirmMute = useCallback(() => {
    setMuteConfirmOpen(false);
    void run({ kind: 'mute', account: author });
  }, [author, run]);

  return {
    pending,
    error,
    hidden: session.isHidden(author, permlink),
    authorMuted: session.isAuthorMuted(author),
    hide,
    muteConfirmOpen,
    requestMute,
    cancelMute,
    confirmMute,
  };
}
