import { z } from 'zod';

/**
 * Local copy of the post being written, in `localStorage` because it is written
 * synchronously: it still lands when the page is reloaded or closed, where a
 * request to the server is cancelled with the page.
 */
const KEY_PREFIX = 'editor:draft-backup:';
/** Copies the author never came back to (a deleted draft, a published post). */
export const EDITOR_DRAFT_BACKUP_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const editorDraftBackupSchema = z.object({
  title: z.string(),
  body: z.string(),
  jsonMetadata: z.unknown(),
  beneficiaries: z.unknown(),
  /** Server `lastUpdated` of the draft this copy was written on top of; null before the first save. */
  baseUpdatedAt: z.number().nullable(),
  /** Device clock; only used to drop old copies. */
  savedAt: z.number(),
});

export type EditorDraftBackup = z.infer<typeof editorDraftBackupSchema>;

function backupKey(username: string, slot: string): string {
  return `${KEY_PREFIX}${username}:${slot}`;
}

function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function parseBackup(raw: string | null): EditorDraftBackup | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = editorDraftBackupSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function readEditorDraftBackup(
  username: string,
  slot: string,
  storage: Storage | null = browserStorage(),
): EditorDraftBackup | null {
  if (!storage) {
    return null;
  }
  try {
    return parseBackup(storage.getItem(backupKey(username, slot)));
  } catch {
    return null;
  }
}

export function writeEditorDraftBackup(
  username: string,
  slot: string,
  backup: EditorDraftBackup,
  storage: Storage | null = browserStorage(),
): void {
  try {
    storage?.setItem(backupKey(username, slot), JSON.stringify(backup));
  } catch {
    // Quota exceeded or storage disabled: the server autosave still runs.
  }
}

export function removeEditorDraftBackup(
  username: string,
  slot: string,
  storage: Storage | null = browserStorage(),
): void {
  try {
    storage?.removeItem(backupKey(username, slot));
  } catch {
    // Storage disabled: nothing was written either.
  }
}

/** Drops copies older than {@link EDITOR_DRAFT_BACKUP_MAX_AGE_MS} and unreadable ones. */
export function pruneEditorDraftBackups(
  now: number,
  storage: Storage | null = browserStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key?.startsWith(KEY_PREFIX)) {
        keys.push(key);
      }
    }
    for (const key of keys) {
      const backup = parseBackup(storage.getItem(key));
      if (!backup || now - backup.savedAt > EDITOR_DRAFT_BACKUP_MAX_AGE_MS) {
        storage.removeItem(key);
      }
    }
  } catch {
    // Storage disabled.
  }
}
