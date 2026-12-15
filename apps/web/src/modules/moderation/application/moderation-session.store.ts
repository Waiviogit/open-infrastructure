import type { ModerationAction } from '../domain/moderation-action';
import {
  EMPTY_MODERATION_SESSION,
  withAuthorMuted,
  withContentHidden,
  type ModerationSession,
} from '../domain/moderation-session';

type Listener = () => void;

let session: ModerationSession = EMPTY_MODERATION_SESSION;
const listeners = new Set<Listener>();

function nextSession(action: ModerationAction, actor: string): ModerationSession {
  switch (action.kind) {
    case 'hide':
    case 'unhide':
      return withContentHidden(session, actor, action.author, action.permlink, action.kind === 'hide');
    case 'mute':
    case 'unmute':
      return withAuthorMuted(session, actor, action.account, action.kind === 'mute');
  }
}

/**
 * Browser-session record of the viewer's own hide / mute broadcasts (see {@link ModerationSession}).
 * One store for every feed, post screen and comment list on the page, so an action made in a post
 * modal also removes the card from the feed under it.
 */
export const moderationSessionStore = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): ModerationSession {
    return session;
  },
  getServerSnapshot(): ModerationSession {
    return EMPTY_MODERATION_SESSION;
  },
  record(action: ModerationAction, actor: string): void {
    const next = nextSession(action, actor);
    if (next === session) {
      return;
    }
    session = next;
    listeners.forEach((listener) => listener());
  },
  reset(): void {
    session = EMPTY_MODERATION_SESSION;
    listeners.forEach((listener) => listener());
  },
};
