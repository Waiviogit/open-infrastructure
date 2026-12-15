import {
  EMPTY_MODERATION_SESSION,
  filterVisibleContent,
  isAuthorMutedInSession,
  isContentHiddenInSession,
  withAuthorMuted,
  withContentHidden,
} from './moderation-session';

const FEED = [
  { authorName: 'spam', permlink: 's1' },
  { authorName: 'alice', permlink: 'p1' },
  { authorName: 'spam', permlink: 's2' },
  { authorName: 'alice', permlink: 'p2' },
];

describe('moderation session', () => {
  it('removes every post of a muted author and nothing else', () => {
    const session = withAuthorMuted(EMPTY_MODERATION_SESSION, 'bob', 'spam', true);

    expect(filterVisibleContent(FEED, session, 'bob')).toEqual([
      { authorName: 'alice', permlink: 'p1' },
      { authorName: 'alice', permlink: 'p2' },
    ]);
  });

  it('removes only the hidden post of an author', () => {
    const session = withContentHidden(EMPTY_MODERATION_SESSION, 'bob', 'alice', 'p1', true);

    expect(filterVisibleContent(FEED, session, 'bob').map((item) => item.permlink)).toEqual([
      's1',
      's2',
      'p2',
    ]);
    expect(isContentHiddenInSession(session, 'bob', 'alice', 'p1')).toBe(true);
    expect(isContentHiddenInSession(session, 'bob', 'alice', 'p2')).toBe(false);
  });

  it('restores the content after unhide and unmute', () => {
    const acted = withAuthorMuted(
      withContentHidden(EMPTY_MODERATION_SESSION, 'bob', 'alice', 'p1', true),
      'bob',
      'spam',
      true,
    );
    const undone = withAuthorMuted(
      withContentHidden(acted, 'bob', 'alice', 'p1', false),
      'bob',
      'spam',
      false,
    );

    expect(filterVisibleContent(FEED, undone, 'bob')).toEqual(FEED);
  });

  it('applies only to the account that acted', () => {
    const session = withAuthorMuted(
      withContentHidden(EMPTY_MODERATION_SESSION, 'bob', 'alice', 'p1', true),
      'bob',
      'spam',
      true,
    );

    expect(filterVisibleContent(FEED, session, 'carol')).toEqual(FEED);
    expect(filterVisibleContent(FEED, session, null)).toEqual(FEED);
    expect(isAuthorMutedInSession(session, 'carol', 'spam')).toBe(false);
  });

  it('starts a new session when another account acts', () => {
    const bob = withAuthorMuted(EMPTY_MODERATION_SESSION, 'bob', 'spam', true);
    const carol = withContentHidden(bob, 'carol', 'alice', 'p1', true);

    expect(isAuthorMutedInSession(carol, 'carol', 'spam')).toBe(false);
    expect(isContentHiddenInSession(carol, 'carol', 'alice', 'p1')).toBe(true);
  });

  it('matches account names without regard to case, permlinks exactly', () => {
    const session = withContentHidden(
      withAuthorMuted(EMPTY_MODERATION_SESSION, 'Bob', 'Spam', true),
      'bob',
      'Alice',
      'p1',
      true,
    );

    expect(isAuthorMutedInSession(session, 'BOB', 'spam')).toBe(true);
    expect(isAuthorMutedInSession(session, 'bob', 'spammer')).toBe(false);
    expect(isContentHiddenInSession(session, 'bob', 'alice', 'p1')).toBe(true);
    expect(isContentHiddenInSession(session, 'bob', 'alice', 'P1')).toBe(false);
  });
});
