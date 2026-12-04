import {
  EDITOR_DRAFT_BACKUP_MAX_AGE_MS,
  pruneEditorDraftBackups,
  readEditorDraftBackup,
  removeEditorDraftBackup,
  writeEditorDraftBackup,
  type EditorDraftBackup,
} from './editor-draft-backup.storage';

class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length(): number {
    return this.items.size;
  }
  clear(): void {
    this.items.clear();
  }
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const NOW = 1_800_000_000_000;

function backup(overrides: Partial<EditorDraftBackup> = {}): EditorDraftBackup {
  return {
    title: 'Title',
    body: '{"root":{}}',
    jsonMetadata: { tags: ['waivio'] },
    beneficiaries: [],
    baseUpdatedAt: null,
    savedAt: NOW,
    ...overrides,
  };
}

describe('editor draft backup storage', () => {
  it('reads back what was written, per user and slot', () => {
    const storage = new MemoryStorage();
    writeEditorDraftBackup('alice', 'new', backup(), storage);

    expect(readEditorDraftBackup('alice', 'new', storage)).toEqual(backup());
    expect(readEditorDraftBackup('alice', 'draft:d1', storage)).toBeNull();
    expect(readEditorDraftBackup('bob', 'new', storage)).toBeNull();
  });

  it('treats a malformed copy as absent', () => {
    const storage = new MemoryStorage();
    storage.setItem('editor:draft-backup:alice:new', '{"title":1}');
    expect(readEditorDraftBackup('alice', 'new', storage)).toBeNull();
    storage.setItem('editor:draft-backup:alice:new', 'not json');
    expect(readEditorDraftBackup('alice', 'new', storage)).toBeNull();
  });

  it('removes a copy', () => {
    const storage = new MemoryStorage();
    writeEditorDraftBackup('alice', 'new', backup(), storage);
    removeEditorDraftBackup('alice', 'new', storage);
    expect(readEditorDraftBackup('alice', 'new', storage)).toBeNull();
  });

  it('does not throw when the quota is exceeded', () => {
    const storage = new MemoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => writeEditorDraftBackup('alice', 'new', backup(), storage)).not.toThrow();
  });

  it('prunes old and unreadable copies and keeps other keys', () => {
    const storage = new MemoryStorage();
    writeEditorDraftBackup('alice', 'draft:fresh', backup(), storage);
    writeEditorDraftBackup(
      'alice',
      'draft:old',
      backup({ savedAt: NOW - EDITOR_DRAFT_BACKUP_MAX_AGE_MS - 1 }),
      storage,
    );
    storage.setItem('editor:draft-backup:alice:broken', '{');
    storage.setItem('unrelated', 'x');

    pruneEditorDraftBackups(NOW, storage);

    expect(readEditorDraftBackup('alice', 'draft:fresh', storage)).not.toBeNull();
    expect(storage.getItem('editor:draft-backup:alice:draft:old')).toBeNull();
    expect(storage.getItem('editor:draft-backup:alice:broken')).toBeNull();
    expect(storage.getItem('unrelated')).toBe('x');
  });
});
