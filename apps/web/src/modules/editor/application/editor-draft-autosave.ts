import { hasLexicalDraftBodyContent } from './editor-body-serialization';

/**
 * A new draft is created only for something the author wrote or attached: a
 * title, body content or linked objects. Defaults every new post has (the
 * `waivio` tag, the default beneficiary, an empty Lexical paragraph) do not
 * count, so opening and leaving the editor never leaves an empty draft behind.
 */
export function hasDraftWorthSaving(input: {
  title: string;
  body: string;
  linkedObjectCount: number;
}): boolean {
  return (
    input.title.trim().length > 0 ||
    hasLexicalDraftBodyContent(input.body) ||
    input.linkedObjectCount > 0
  );
}

/** What the editor last wrote, compared field by field to decide whether a save is needed. */
export type EditorDraftPersistSnapshot = {
  title: string;
  body: string;
  draftId: string | null;
  linkedObjectsJson: string;
  tagsJson: string;
  rewardMode: string;
  selfUpvote: boolean;
  beneficiariesJson: string;
};

/** Content fields only: a new `draftId` alone does not make the text unsaved. */
export function isSameDraftContent(
  a: EditorDraftPersistSnapshot,
  b: EditorDraftPersistSnapshot,
): boolean {
  return (
    a.title === b.title &&
    a.body === b.body &&
    a.linkedObjectsJson === b.linkedObjectsJson &&
    a.tagsJson === b.tagsJson &&
    a.rewardMode === b.rewardMode &&
    a.selfUpvote === b.selfUpvote &&
    a.beneficiariesJson === b.beneficiariesJson
  );
}

/** Slot of the local copy for a never-saved new post. */
export const NEW_POST_BACKUP_SLOT = 'new';

/**
 * One local copy per post being written: editing a published post keeps one slot
 * (`edit:<permlink>`) whether or not its draft exists yet, a saved draft has
 * `draft:<id>`, and a new post that never reached the server has `new`.
 */
export function editorDraftBackupSlot(input: {
  draftId: string | null;
  editPermlink: string | null;
}): string {
  if (input.editPermlink) {
    return `edit:${input.editPermlink}`;
  }
  if (input.draftId) {
    return `draft:${input.draftId}`;
  }
  return NEW_POST_BACKUP_SLOT;
}

/**
 * The local copy wins only when the server draft has not changed since the copy was
 * made: `serverUpdatedAt` is the draft's `lastUpdated` now, `baseUpdatedAt` the one the
 * copy was written on top of. Both come from the server clock, so the device clock never
 * decides. A newer server draft (saved on another device) wins.
 */
export function shouldRestoreDraftBackup(input: {
  baseUpdatedAt: number | null;
  serverUpdatedAt: number | null;
}): boolean {
  if (input.serverUpdatedAt === null) {
    return true;
  }
  return input.baseUpdatedAt !== null && input.baseUpdatedAt >= input.serverUpdatedAt;
}
