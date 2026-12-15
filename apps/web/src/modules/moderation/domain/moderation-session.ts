/**
 * Hide / mute actions the viewer made in this browser session. Feeds drop the matching items at
 * once; the server filters them for good after the indexer has read the broadcast.
 * @see docs/spec/content-moderation.md
 */
export type ModerationSession = {
  /** Account that made the actions; another viewer starts from an empty session. */
  actor: string | null;
  hiddenKeys: ReadonlySet<string>;
  mutedAuthors: ReadonlySet<string>;
};

export const EMPTY_MODERATION_SESSION: ModerationSession = {
  actor: null,
  hiddenKeys: new Set<string>(),
  mutedAuthors: new Set<string>(),
};

/** Content with the Hive `author/permlink` key: post, comment or thread. */
export type ModeratedContent = { authorName: string; permlink: string };

function normalizeAccount(name: string): string {
  return name.trim().toLowerCase();
}

export function moderationContentKey(author: string, permlink: string): string {
  return `${normalizeAccount(author)}/${permlink.trim()}`;
}

function sessionOf(session: ModerationSession, actor: string): ModerationSession {
  const name = normalizeAccount(actor);
  return session.actor === name ? session : { ...EMPTY_MODERATION_SESSION, actor: name };
}

function withValue(values: ReadonlySet<string>, value: string, present: boolean): ReadonlySet<string> {
  if (values.has(value) === present) {
    return values;
  }
  const next = new Set(values);
  if (present) {
    next.add(value);
  } else {
    next.delete(value);
  }
  return next;
}

export function withContentHidden(
  session: ModerationSession,
  actor: string,
  author: string,
  permlink: string,
  hidden: boolean,
): ModerationSession {
  const base = sessionOf(session, actor);
  const key = moderationContentKey(author, permlink);
  return { ...base, hiddenKeys: withValue(base.hiddenKeys, key, hidden) };
}

export function withAuthorMuted(
  session: ModerationSession,
  actor: string,
  author: string,
  muted: boolean,
): ModerationSession {
  const base = sessionOf(session, actor);
  return {
    ...base,
    mutedAuthors: withValue(base.mutedAuthors, normalizeAccount(author), muted),
  };
}

function appliesTo(session: ModerationSession, viewer: string | null): boolean {
  return viewer != null && session.actor != null && session.actor === normalizeAccount(viewer);
}

export function isAuthorMutedInSession(
  session: ModerationSession,
  viewer: string | null,
  author: string,
): boolean {
  return appliesTo(session, viewer) && session.mutedAuthors.has(normalizeAccount(author));
}

export function isContentHiddenInSession(
  session: ModerationSession,
  viewer: string | null,
  author: string,
  permlink: string,
): boolean {
  return (
    appliesTo(session, viewer) && session.hiddenKeys.has(moderationContentKey(author, permlink))
  );
}

/** Items the viewer has neither hidden nor muted the author of in this session. */
export function filterVisibleContent<T extends ModeratedContent>(
  items: readonly T[],
  session: ModerationSession,
  viewer: string | null,
): T[] {
  if (!appliesTo(session, viewer)) {
    return [...items];
  }
  return items.filter(
    (item) =>
      !session.mutedAuthors.has(normalizeAccount(item.authorName)) &&
      !session.hiddenKeys.has(moderationContentKey(item.authorName, item.permlink)),
  );
}
