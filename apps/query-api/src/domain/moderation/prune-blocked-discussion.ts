/** Shape of a comment tree keyed by `author/permlink` ids. */
export interface DiscussionTreeShape {
  rootCommentIds: string[];
  childrenById: Record<string, string[]>;
  commentKeys: string[];
}

function collectWithReplies(
  blockedIds: ReadonlySet<string>,
  childrenById: Record<string, string[]>,
): Set<string> {
  const removed = new Set<string>();
  const pending = [...blockedIds];
  while (pending.length > 0) {
    const id = pending.pop() as string;
    if (removed.has(id)) {
      continue;
    }
    removed.add(id);
    pending.push(...(childrenById[id] ?? []));
  }
  return removed;
}

/**
 * Removes blocked comments (hidden, or by a muted author) together with all their replies.
 * A reply under moderated content is not shown even when the reply itself is fine.
 * @see docs/spec/content-moderation.md
 */
export function pruneBlockedDiscussion<T extends DiscussionTreeShape>(
  tree: T,
  blockedIds: ReadonlySet<string>,
): T {
  if (blockedIds.size === 0) {
    return tree;
  }
  const removed = collectWithReplies(blockedIds, tree.childrenById);
  const kept = (id: string): boolean => !removed.has(id);

  const childrenById: Record<string, string[]> = {};
  for (const [id, children] of Object.entries(tree.childrenById)) {
    if (!kept(id)) {
      continue;
    }
    const keptChildren = children.filter(kept);
    if (keptChildren.length > 0) {
      childrenById[id] = keptChildren;
    }
  }

  return {
    ...tree,
    rootCommentIds: tree.rootCommentIds.filter(kept),
    childrenById,
    commentKeys: tree.commentKeys.filter(kept),
  };
}
