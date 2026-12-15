import { pruneBlockedDiscussion, type DiscussionTreeShape } from './prune-blocked-discussion';

function tree(overrides: Partial<DiscussionTreeShape>): DiscussionTreeShape {
  return { rootCommentIds: [], childrenById: {}, commentKeys: [], ...overrides };
}

describe('pruneBlockedDiscussion', () => {
  it('removes a blocked comment together with its replies', () => {
    const result = pruneBlockedDiscussion(
      tree({
        rootCommentIds: ['bob/c1', 'carol/d1'],
        childrenById: {
          'alice/post': ['bob/c1', 'carol/d1'],
          'bob/c1': ['dave/c2'],
          'dave/c2': ['erin/c3'],
        },
        commentKeys: ['bob/c1', 'dave/c2', 'erin/c3', 'carol/d1'],
      }),
      new Set(['bob/c1']),
    );

    expect(result).toEqual({
      rootCommentIds: ['carol/d1'],
      childrenById: { 'alice/post': ['carol/d1'] },
      commentKeys: ['carol/d1'],
    });
  });

  it('cuts each branch at its own blocked node and keeps clean branches whole', () => {
    const result = pruneBlockedDiscussion(
      tree({
        rootCommentIds: ['a/1', 'b/1', 'c/1'],
        childrenById: {
          'alice/post': ['a/1', 'b/1', 'c/1'],
          'a/1': ['a/2'],
          'a/2': ['a/3'],
          'b/1': ['b/2'],
          'c/1': ['spam/leaf', 'c/2'],
        },
        commentKeys: ['a/1', 'a/2', 'a/3', 'b/1', 'b/2', 'c/1', 'spam/leaf', 'c/2'],
      }),
      new Set(['a/2', 'spam/leaf']),
    );

    expect(result).toEqual({
      rootCommentIds: ['a/1', 'b/1', 'c/1'],
      childrenById: {
        'alice/post': ['a/1', 'b/1', 'c/1'],
        'b/1': ['b/2'],
        'c/1': ['c/2'],
      },
      commentKeys: ['a/1', 'b/1', 'b/2', 'c/1', 'c/2'],
    });
  });

  it('returns the tree unchanged when nothing is blocked', () => {
    const input = tree({
      rootCommentIds: ['bob/c1'],
      childrenById: { 'alice/post': ['bob/c1'] },
      commentKeys: ['bob/c1'],
    });

    expect(pruneBlockedDiscussion(input, new Set())).toEqual(input);
  });

  it('terminates on a reply cycle', () => {
    const result = pruneBlockedDiscussion(
      tree({
        rootCommentIds: ['a/1'],
        childrenById: { 'a/1': ['a/2'], 'a/2': ['a/1'] },
        commentKeys: ['a/1', 'a/2'],
      }),
      new Set(['a/1']),
    );

    expect(result).toEqual({ rootCommentIds: [], childrenById: {}, commentKeys: [] });
  });
});
