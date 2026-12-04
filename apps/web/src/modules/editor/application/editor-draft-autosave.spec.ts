import {
  editorDraftBackupSlot,
  hasDraftWorthSaving,
  isSameDraftContent,
  NEW_POST_BACKUP_SLOT,
  shouldRestoreDraftBackup,
} from './editor-draft-autosave';

const EMPTY_LEXICAL_BODY = JSON.stringify({
  root: {
    type: 'root', version: 1, direction: null, format: '', indent: 0,
    children: [{ type: 'paragraph', version: 1, direction: null, format: '', indent: 0, children: [] }],
  },
});

describe('hasDraftWorthSaving', () => {
  it('does not create a draft for an untouched editor (defaults only, empty paragraph)', () => {
    expect(hasDraftWorthSaving({ title: '  ', body: EMPTY_LEXICAL_BODY, linkedObjectCount: 0 })).toBe(false);
    expect(hasDraftWorthSaving({ title: '', body: '', linkedObjectCount: 0 })).toBe(false);
  });

  it('creates a draft once there is a title, body text or a linked object', () => {
    expect(hasDraftWorthSaving({ title: 'Pizza', body: '', linkedObjectCount: 0 })).toBe(true);
    expect(hasDraftWorthSaving({ title: '', body: 'plain text', linkedObjectCount: 0 })).toBe(true);
    expect(hasDraftWorthSaving({ title: '', body: EMPTY_LEXICAL_BODY, linkedObjectCount: 1 })).toBe(true);
  });
});

describe('editorDraftBackupSlot', () => {
  it('keeps one slot per published post being edited, draft or not', () => {
    expect(editorDraftBackupSlot({ draftId: null, editPermlink: 'my-post' })).toBe('edit:my-post');
    expect(editorDraftBackupSlot({ draftId: 'd1', editPermlink: 'my-post' })).toBe('edit:my-post');
  });

  it('uses the draft id once saved and the new-post slot before', () => {
    expect(editorDraftBackupSlot({ draftId: 'd1', editPermlink: null })).toBe('draft:d1');
    expect(editorDraftBackupSlot({ draftId: null, editPermlink: null })).toBe(NEW_POST_BACKUP_SLOT);
  });
});

describe('shouldRestoreDraftBackup', () => {
  it('restores when there is no server draft (new post never saved)', () => {
    expect(shouldRestoreDraftBackup({ baseUpdatedAt: null, serverUpdatedAt: null })).toBe(true);
  });

  it('restores when the server draft has not changed since the copy was made', () => {
    expect(shouldRestoreDraftBackup({ baseUpdatedAt: 100, serverUpdatedAt: 100 })).toBe(true);
  });

  it('lets a newer server draft (another device) win', () => {
    expect(shouldRestoreDraftBackup({ baseUpdatedAt: 100, serverUpdatedAt: 200 })).toBe(false);
    expect(shouldRestoreDraftBackup({ baseUpdatedAt: null, serverUpdatedAt: 200 })).toBe(false);
  });
});

describe('isSameDraftContent', () => {
  const base = {
    title: 't',
    body: 'b',
    draftId: null,
    linkedObjectsJson: '[]',
    tagsJson: '[]',
    rewardMode: 'fifty_fifty',
    selfUpvote: false,
    beneficiariesJson: '[]',
  };

  it('ignores the draft id: getting one does not make the text unsaved', () => {
    expect(isSameDraftContent(base, { ...base, draftId: 'd1' })).toBe(true);
  });

  it('sees any content change', () => {
    expect(isSameDraftContent(base, { ...base, body: 'b2' })).toBe(false);
    expect(isSameDraftContent(base, { ...base, tagsJson: '["x"]' })).toBe(false);
  });
});
