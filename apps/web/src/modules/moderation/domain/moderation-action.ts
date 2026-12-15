/** One moderation broadcast of the signed-in account. */
export type ModerationAction =
  | { kind: 'hide' | 'unhide'; author: string; permlink: string }
  | { kind: 'mute' | 'unmute'; account: string };
