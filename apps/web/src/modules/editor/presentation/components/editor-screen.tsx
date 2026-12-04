'use client';

import { useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import type { SearchObjectResult } from '@/modules/app-header/domain/search-response.schema';
import { POST_MODAL_TITLE_CLASSES } from '@/modules/feed/presentation/components/post-body-typography';
import {
  fetchSearchObjectById,
  fetchSearchObjectsByIds,
} from '@/modules/app-header/infrastructure/search.client';
import { useI18n } from '@/i18n/providers/i18n-provider';

import { hasLexicalDraftBodyContent } from '../../application/editor-body-serialization';
import {
  editorDraftBackupSlot,
  hasDraftWorthSaving,
  isSameDraftContent,
  NEW_POST_BACKUP_SLOT,
  shouldRestoreDraftBackup,
  type EditorDraftPersistSnapshot,
} from '../../application/editor-draft-autosave';
import {
  addPostEditorTagForHashtagObject,
  initialPostEditorTags,
  mergeRewardModeIntoJsonMetadata,
  mergeSelfUpvoteIntoJsonMetadata,
  mergeTagsIntoJsonMetadata,
  parseBeneficiariesFromDraft,
  parseRewardModeFromJsonMetadata,
  parseSelfUpvoteFromJsonMetadata,
  serializeBeneficiariesForPersist,
  validateBeneficiaries,
} from '../../application/post-editor-advanced-settings';
import { resolveEditorPublishDockStatus } from '../../application/resolve-editor-publish-dock-status';
import {
  appendLinkedObjectIfAbsent,
  mergeJsonMetadataWithObjects,
  parseLinkedObjectsFromJsonMetadata,
  serializeLinkedObjectsForPersist,
  validateLinkedObjectPercents,
} from '../../application/post-editor-objects-metadata';
import type { PostEditorBeneficiary } from '../../domain/post-editor-advanced-settings';
import type { PostEditorRewardMode } from '../../domain/post-editor-advanced-settings';
import { useEditorPostPublish } from '../../application/use-editor-post-publish';
import type { PostEditorLinkedObject } from '../../domain/post-editor-linked-object';
import type { PostEditTarget } from '../../domain/post-edit-target';
import {
  EDITOR_ATTACH_OBJECT_QUERY,
} from '../../domain/post-editor-object-create-return';
import {
  createUserDraftAction,
  patchUserDraftAction,
} from '../../infrastructure/drafts.actions';
import {
  pruneEditorDraftBackups,
  readEditorDraftBackup,
  removeEditorDraftBackup,
  writeEditorDraftBackup,
} from '../../infrastructure/editor-draft-backup.storage';
import { EditorAdvancedSettingsPanel } from './editor-advanced-settings-panel';
import { EditorAttachedObjectsPanel } from './editor-attached-objects-panel';
import { EditorCreateObjectModal } from './editor-create-object-modal';
import { EditorPostPreviewModal } from './editor-post-preview-modal';
import { EditorPublishDock } from './editor-publish-dock';
import { LexicalPostEditor } from './lexical-editor';
import { EDITOR_SIDEBAR_DRAFTS_LIMIT } from '../../domain/editor-last-drafts';
import {
  LastDraftsSidebar,
  type LastDraftSidebarItem,
} from './last-drafts-sidebar';

const POST_TITLE_MAX_LENGTH = 255;
/** Server save after a pause in typing; every change is also copied locally at once. */
const AUTOSAVE_DEBOUNCE_MS = 1500;

type EditorDraftState = {
  title: string;
  body: string;
  draftId: string | null;
  jsonMetadata: unknown;
  linkedObjects: PostEditorLinkedObject[];
  tags: string[];
  rewardMode: PostEditorRewardMode;
  selfUpvote: boolean;
  beneficiaries: PostEditorBeneficiary[];
};

function persistSnapshotOf(state: EditorDraftState): EditorDraftPersistSnapshot {
  return {
    title: state.title,
    body: state.body,
    draftId: state.draftId,
    linkedObjectsJson: serializeLinkedObjectsForPersist(state.linkedObjects),
    tagsJson: JSON.stringify(state.tags),
    rewardMode: state.rewardMode,
    selfUpvote: state.selfUpvote,
    beneficiariesJson: serializeBeneficiariesForPersist(state.beneficiaries),
  };
}

function jsonMetadataPayloadOf(state: EditorDraftState): unknown {
  return mergeSelfUpvoteIntoJsonMetadata(
    mergeRewardModeIntoJsonMetadata(
      mergeTagsIntoJsonMetadata(
        mergeJsonMetadataWithObjects(state.jsonMetadata, state.linkedObjects),
        state.tags,
      ),
      state.rewardMode,
    ),
    state.selfUpvote,
  );
}

export type EditorScreenProps = {
  username: string;
  initialTitle?: string;
  initialBody?: string;
  /** Resolved draft id when loading by permlink/draftId on the server. */
  initialDraftId?: string | null;
  /** Server `lastUpdated` of the loaded draft: decides whether a local copy is newer. */
  initialDraftUpdatedAt?: number | null;
  /** Draft `jsonMetadata` from query-api (includes `objects`). */
  initialJsonMetadata?: unknown;
  /** From server env (`getPostEditorDefaultBeneficiary`). */
  defaultBeneficiary?: PostEditorBeneficiary | null;
  initialBeneficiaries?: unknown;
  sidebarDrafts: LastDraftSidebarItem[];
  /** Editing a published post (same permlink; payout settings locked). */
  editTarget?: PostEditTarget | null;
  /** From server env (`isPostEditorGooglePlacesEnabled`): Google Maps places in `#` search. */
  googlePlacesEnabled?: boolean;
};

export function EditorScreen({
  username,
  initialTitle = '',
  initialBody = '',
  initialDraftId = null,
  initialDraftUpdatedAt = null,
  initialJsonMetadata = null,
  defaultBeneficiary = null,
  initialBeneficiaries = null,
  sidebarDrafts,
  editTarget = null,
  googlePlacesEnabled = false,
}: EditorScreenProps) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const attachHandledRef = useRef(false);
  const [title, setTitle] = useState(initialTitle);
  const [body, setBody] = useState(initialBody);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [jsonMetadata, setJsonMetadata] = useState<unknown>(initialJsonMetadata);
  const [linkedObjects, setLinkedObjects] = useState<PostEditorLinkedObject[]>(() =>
    parseLinkedObjectsFromJsonMetadata(initialJsonMetadata),
  );
  const [searchResultsById, setSearchResultsById] = useState<
    Record<string, SearchObjectResult>
  >({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [createObjectOpen, setCreateObjectOpen] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [rewardMode, setRewardMode] = useState<PostEditorRewardMode>(() =>
    parseRewardModeFromJsonMetadata(initialJsonMetadata),
  );
  const [selfUpvote, setSelfUpvote] = useState<boolean>(() =>
    parseSelfUpvoteFromJsonMetadata(initialJsonMetadata),
  );
  const [tags, setTags] = useState<string[]>(() =>
    initialPostEditorTags(initialJsonMetadata, initialDraftId === null),
  );
  const [beneficiaries, setBeneficiaries] = useState<PostEditorBeneficiary[]>(
    () =>
      parseBeneficiariesFromDraft(initialBeneficiaries, defaultBeneficiary, username),
  );

  /** Remounts the Lexical editor with a body restored from the local copy. */
  const [editorMount, setEditorMount] = useState({ key: 0, body: initialBody });
  /** The draft this screen saved, shown in "Last drafts" without a server round trip. */
  const [savedDraftItem, setSavedDraftItem] = useState<LastDraftSidebarItem | null>(null);

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Saves run one at a time, so a slow create is never followed by a second create. */
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const serverUpdatedAtRef = useRef<number | null>(initialDraftUpdatedAt);
  /** The local copy is only written after the mount check has read the previous one. */
  const backupCheckedRef = useRef(false);
  const stateRef = useRef<EditorDraftState>({
    title,
    body,
    draftId,
    jsonMetadata,
    linkedObjects,
    tags,
    rewardMode,
    selfUpvote,
    beneficiaries,
  });
  const lastPersistedRef = useRef<EditorDraftPersistSnapshot>(
    persistSnapshotOf(stateRef.current),
  );
  const editPermlink = editTarget?.permlink ?? null;

  /**
   * Writes the local copy synchronously, or drops it once the server holds the same text.
   * Safe to call from `pagehide`: nothing here is async.
   */
  const syncLocalBackup = useCallback(() => {
    if (!backupCheckedRef.current) {
      return;
    }
    const state = stateRef.current;
    const slot = editorDraftBackupSlot({ draftId: state.draftId, editPermlink });
    const snapshot = persistSnapshotOf(state);
    const nothingToKeep =
      isSameDraftContent(snapshot, lastPersistedRef.current) ||
      (slot === NEW_POST_BACKUP_SLOT &&
        !hasDraftWorthSaving({
          title: state.title,
          body: state.body,
          linkedObjectCount: state.linkedObjects.length,
        }));
    if (nothingToKeep) {
      removeEditorDraftBackup(username, slot);
      return;
    }
    writeEditorDraftBackup(username, slot, {
      title: state.title,
      body: state.body,
      jsonMetadata: jsonMetadataPayloadOf(state),
      beneficiaries: state.beneficiaries,
      baseUpdatedAt: serverUpdatedAtRef.current,
      savedAt: Date.now(),
    });
  }, [username, editPermlink]);

  useEffect(() => {
    stateRef.current = {
      title,
      body,
      draftId,
      jsonMetadata,
      linkedObjects,
      tags,
      rewardMode,
      selfUpvote,
      beneficiaries,
    };
    syncLocalBackup();
  }, [
    syncLocalBackup,
    title,
    body,
    draftId,
    jsonMetadata,
    linkedObjects,
    tags,
    rewardMode,
    selfUpvote,
    beneficiaries,
  ]);

  useEffect(() => {
    const ids = linkedObjects.map((o) => o.objectId);
    if (ids.length === 0) {
      return;
    }
    const controller = new AbortController();
    void fetchSearchObjectsByIds(ids, { signal: controller.signal }).then(
      (objects) => {
        if (controller.signal.aborted || !objects) {
          return;
        }
        setSearchResultsById((prev) => {
          const next = { ...prev };
          for (const result of objects) {
            next[result.object_id] = result;
          }
          return next;
        });
      },
    );
    return () => controller.abort();
  }, [linkedObjects]);

  const cacheSearchResult = useCallback((result: SearchObjectResult) => {
    setSearchResultsById((prev) => ({ ...prev, [result.object_id]: result }));
  }, []);

  const buildJsonMetadataPayload = useCallback(
    (
      meta0: unknown,
      linked0: PostEditorLinkedObject[],
      tags0: string[],
      reward0: PostEditorRewardMode,
    ) =>
      mergeRewardModeIntoJsonMetadata(
        mergeTagsIntoJsonMetadata(
          mergeJsonMetadataWithObjects(meta0, linked0),
          tags0,
        ),
        reward0,
      ),
    [],
  );

  const runSave = useCallback(async () => {
    const state = stateRef.current;
    const snapshot = persistSnapshotOf(state);
    if (state.draftId !== null && isSameDraftContent(snapshot, lastPersistedRef.current)) {
      return;
    }
    if (
      !state.draftId &&
      !hasDraftWorthSaving({
        title: state.title,
        body: state.body,
        linkedObjectCount: state.linkedObjects.length,
      })
    ) {
      return;
    }
    const payload = {
      title: state.title,
      body: state.body,
      jsonMetadata: jsonMetadataPayloadOf(state),
      beneficiaries: state.beneficiaries,
    };
    let result: Awaited<ReturnType<typeof createUserDraftAction>>;
    try {
      result = state.draftId
        ? await patchUserDraftAction(username, { draftId: state.draftId }, payload)
        : await createUserDraftAction(username, {
            ...payload,
            ...(editTarget
              ? { permlink: editTarget.permlink, parentPermlink: editTarget.parentPermlink }
              : {}),
          });
    } catch {
      // Network failure: the local copy keeps the text, the next change or flush retries.
      return;
    }
    if (!result.ok) {
      return;
    }
    const saved = result.value;
    lastPersistedRef.current = { ...snapshot, draftId: saved.draftId };
    serverUpdatedAtRef.current = saved.lastUpdated;
    stateRef.current = {
      ...stateRef.current,
      draftId: saved.draftId,
      jsonMetadata: saved.jsonMetadata,
    };
    setDraftId(saved.draftId);
    setJsonMetadata(saved.jsonMetadata);
    setSavedDraftItem({
      draftId: saved.draftId,
      title: saved.title,
      lastUpdated: saved.lastUpdated,
    });
    if (!state.draftId && !editTarget) {
      removeEditorDraftBackup(username, NEW_POST_BACKUP_SLOT);
      // Router-synced URL change without a server render: the screen is not remounted,
      // so text typed while this save ran stays in the editor.
      window.history.replaceState(
        null,
        '',
        `/editor?draftId=${encodeURIComponent(saved.draftId)}`,
      );
    }
    syncLocalBackup();
  }, [username, editTarget, syncLocalBackup]);

  const runSaveRef = useRef(runSave);
  useEffect(() => {
    runSaveRef.current = runSave;
  }, [runSave]);

  const enqueueSave = useCallback((): Promise<void> => {
    const next = saveQueueRef.current.then(() => runSaveRef.current());
    saveQueueRef.current = next.catch(() => undefined);
    return next;
  }, []);

  const flushSave = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    await enqueueSave();
  }, [enqueueSave]);

  const scheduleSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void enqueueSave();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [enqueueSave]);

  const handleLinkedObjectsChange = useCallback(
    (next: PostEditorLinkedObject[]) => {
      if (!validateLinkedObjectPercents(next).ok) {
        return;
      }
      setLinkedObjects(next);
      setJsonMetadata((prev: unknown) =>
        buildJsonMetadataPayload(prev, next, tags, rewardMode),
      );
    },
    [buildJsonMetadataPayload, tags, rewardMode],
  );

  const handleTagsChange = useCallback(
    (next: string[]) => {
      setTags(next);
      setJsonMetadata((prev: unknown) =>
        buildJsonMetadataPayload(prev, linkedObjects, next, rewardMode),
      );
      scheduleSave();
    },
    [buildJsonMetadataPayload, linkedObjects, rewardMode, scheduleSave],
  );

  const handleRewardModeChange = useCallback(
    (next: PostEditorRewardMode) => {
      setRewardMode(next);
      setJsonMetadata((prev: unknown) =>
        buildJsonMetadataPayload(prev, linkedObjects, tags, next),
      );
      scheduleSave();
    },
    [buildJsonMetadataPayload, linkedObjects, tags, scheduleSave],
  );

  const handleSelfUpvoteChange = useCallback(
    (next: boolean) => {
      setSelfUpvote(next);
      scheduleSave();
    },
    [scheduleSave],
  );

  const handleBeneficiariesChange = useCallback(
    (next: PostEditorBeneficiary[]) => {
      if (!validateBeneficiaries(next, username).ok) {
        return;
      }
      setBeneficiaries(next);
      scheduleSave();
    },
    [username, scheduleSave],
  );

  const handleLinkedObjectsChangeWithSave = useCallback(
    (next: PostEditorLinkedObject[]) => {
      handleLinkedObjectsChange(next);
      scheduleSave();
    },
    [handleLinkedObjectsChange, scheduleSave],
  );

  /**
   * Reads and advances `stateRef` synchronously so several objects linked in a
   * row (paste with many object links, `#` + async lookups) all stick.
   */
  const handleObjectLinkedFromEditor = useCallback(
    (result: SearchObjectResult) => {
      cacheSearchResult(result);
      const snap = stateRef.current;
      const { objects, added: linkedAdded } = appendLinkedObjectIfAbsent(
        snap.linkedObjects,
        result,
      );
      const nextTags = addPostEditorTagForHashtagObject(snap.tags, result);
      const tagsChanged = nextTags.length !== snap.tags.length;
      if (!linkedAdded && !tagsChanged) {
        return;
      }
      const nextLinked = linkedAdded ? objects : snap.linkedObjects;
      const tagsNext = tagsChanged ? nextTags : snap.tags;
      stateRef.current = { ...snap, linkedObjects: nextLinked, tags: tagsNext };
      setLinkedObjects(nextLinked);
      setTags(tagsNext);
      setJsonMetadata((prev: unknown) =>
        buildJsonMetadataPayload(prev, nextLinked, tagsNext, snap.rewardMode),
      );
      scheduleSave();
    },
    [cacheSearchResult, buildJsonMetadataPayload, scheduleSave],
  );

  const attachReturnedObject = useCallback(
    async (objectId: string) => {
      let result = await fetchSearchObjectById(objectId);
      if (!result) {
        result = {
          object_id: objectId,
          object_type: '',
          name: objectId,
          image_url: null,
          parent_name: null,
        };
      }
      const snap = stateRef.current;
      const { objects, added } = appendLinkedObjectIfAbsent(
        snap.linkedObjects,
        result,
      );
      if (!added || !validateLinkedObjectPercents(objects).ok) {
        return;
      }
      const nextTags = addPostEditorTagForHashtagObject(snap.tags, result);
      const tagsChanged = nextTags.length !== snap.tags.length;
      setSearchResultsById((prev) => ({
        ...prev,
        [result.object_id]: result,
      }));
      setLinkedObjects(objects);
      if (tagsChanged) {
        setTags(nextTags);
      }
      setJsonMetadata((prev: unknown) =>
        buildJsonMetadataPayload(
          prev,
          objects,
          tagsChanged ? nextTags : snap.tags,
          snap.rewardMode,
        ),
      );
      await flushSave();
    },
    [buildJsonMetadataPayload, flushSave],
  );

  const handleOpenCreateObject = useCallback(async () => {
    await flushSave();
    setCreateObjectOpen(true);
  }, [flushSave]);

  useEffect(() => {
    const attachId = searchParams.get(EDITOR_ATTACH_OBJECT_QUERY)?.trim();
    if (!attachId || attachHandledRef.current) {
      return;
    }
    attachHandledRef.current = true;
    void (async () => {
      await attachReturnedObject(attachId);
      // Read the URL after the save: creating the draft may have added `draftId`.
      const url = new URL(window.location.href);
      url.searchParams.delete(EDITOR_ATTACH_OBJECT_QUERY);
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    })();
  }, [attachReturnedObject, searchParams]);

  /**
   * Once per mount: a local copy left by a reload, a closed tab or a failed save comes
   * back into the editor (unless the server draft changed since) and goes to the server.
   */
  useEffect(() => {
    if (backupCheckedRef.current) {
      return;
    }
    pruneEditorDraftBackups(Date.now());
    const slot = editorDraftBackupSlot({ draftId: initialDraftId, editPermlink });
    const backup = readEditorDraftBackup(username, slot);
    backupCheckedRef.current = true;
    if (!backup) {
      return;
    }
    if (
      !shouldRestoreDraftBackup({
        baseUpdatedAt: backup.baseUpdatedAt,
        serverUpdatedAt: initialDraftUpdatedAt,
      })
    ) {
      removeEditorDraftBackup(username, slot);
      return;
    }
    const restored: EditorDraftState = {
      title: backup.title,
      body: backup.body,
      draftId: initialDraftId,
      jsonMetadata: backup.jsonMetadata,
      linkedObjects: parseLinkedObjectsFromJsonMetadata(backup.jsonMetadata),
      tags: initialPostEditorTags(backup.jsonMetadata, initialDraftId === null),
      rewardMode: parseRewardModeFromJsonMetadata(backup.jsonMetadata),
      selfUpvote: parseSelfUpvoteFromJsonMetadata(backup.jsonMetadata),
      beneficiaries: parseBeneficiariesFromDraft(
        backup.beneficiaries,
        defaultBeneficiary,
        username,
      ),
    };
    if (isSameDraftContent(persistSnapshotOf(restored), lastPersistedRef.current)) {
      removeEditorDraftBackup(username, slot);
      return;
    }
    stateRef.current = restored;
    setTitle(restored.title);
    setBody(restored.body);
    setJsonMetadata(restored.jsonMetadata);
    setLinkedObjects(restored.linkedObjects);
    setTags(restored.tags);
    setRewardMode(restored.rewardMode);
    setSelfUpvote(restored.selfUpvote);
    setBeneficiaries(restored.beneficiaries);
    setEditorMount((prev) => ({ key: prev.key + 1, body: restored.body }));
    void flushSave();
  }, [
    defaultBeneficiary,
    editPermlink,
    flushSave,
    initialDraftId,
    initialDraftUpdatedAt,
    username,
  ]);

  useEffect(() => {
    const flush = () => {
      // Synchronous, so it lands even when the page is going away and the request is cancelled.
      syncLocalBackup();
      void flushSave();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [syncLocalBackup, flushSave]);

  const shownSidebarDrafts = useMemo(
    () =>
      savedDraftItem
        ? [
            savedDraftItem,
            ...sidebarDrafts.filter((d) => d.draftId !== savedDraftItem.draftId),
          ].slice(0, EDITOR_SIDEBAR_DRAFTS_LIMIT)
        : sidebarDrafts,
    [savedDraftItem, sidebarDrafts],
  );

  const clearLocalBackup = useCallback(() => {
    removeEditorDraftBackup(
      username,
      editorDraftBackupSlot({ draftId: stateRef.current.draftId, editPermlink }),
    );
  }, [username, editPermlink]);

  const objectValidation = validateLinkedObjectPercents(linkedObjects);
  const hasTitle = title.trim().length > 0;
  const hasBody = hasLexicalDraftBodyContent(body);
  const canPreview = hasTitle && hasBody;

  const dockStatus = useMemo(() => {
    const { messageKey, warning } = resolveEditorPublishDockStatus({
      linkedObjectsOk: objectValidation.ok,
      hasTitle,
      hasBody,
      legalAccepted,
    });
    return { line: t(messageKey), warning };
  }, [
    objectValidation.ok,
    hasTitle,
    hasBody,
    legalAccepted,
    t,
  ]);

  const {
    publish,
    phase: publishPhase,
    error: publishError,
    setError: setPublishError,
    canPublish,
    busy: publishBusy,
  } = useEditorPostPublish({
    username,
    title,
    body,
    jsonMetadata,
    linkedObjects,
    tags,
    rewardMode,
    beneficiaries,
    draftId,
    legalAccepted,
    flushSave,
    onPublished: clearLocalBackup,
    selfUpvote,
    editTarget,
  });

  return (
    <main className="w-full min-w-0 py-section-y-sm pb-[calc(var(--shell-header-height,4rem)+0.75rem)]">
      <div
        className={[
          'grid w-full grid-cols-1 items-start gap-y-6',
          'lg:grid-cols-[minmax(0,1fr)_minmax(0,var(--shell-right-width))]',
          'lg:gap-x-card-padding',
        ].join(' ')}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <input
              id="post-title"
              type="text"
              name="title"
              value={title}
              maxLength={POST_TITLE_MAX_LENGTH}
              onChange={(e) => {
                setTitle(e.target.value);
                scheduleSave();
              }}
              placeholder={t('title_placeholder')}
              className={[
                'w-full rounded-btn border border-border bg-surface-control px-3 py-2',
                POST_MODAL_TITLE_CLASSES,
                'placeholder:text-fg-tertiary',
                'outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
              ].join(' ')}
              autoComplete="off"
            />
          </div>

          <LexicalPostEditor
            key={editorMount.key}
            variant="document"
            bodyPlaceholder={t('story_placeholder')}
            initialBody={editorMount.body || undefined}
            onBodyChange={(serialized) => {
              setBody(serialized);
              scheduleSave();
            }}
            onObjectLinkedFromEditor={handleObjectLinkedFromEditor}
            hashObjectSearch={{ username, googlePlaces: googlePlacesEnabled }}
          />

          <EditorAdvancedSettingsPanel
            username={username}
            rewardMode={rewardMode}
            onRewardModeChange={handleRewardModeChange}
            beneficiaries={beneficiaries}
            onBeneficiariesChange={handleBeneficiariesChange}
            tags={tags}
            onTagsChange={handleTagsChange}
            selfUpvote={selfUpvote}
            onSelfUpvoteChange={handleSelfUpvoteChange}
            payoutLocked={Boolean(editTarget)}
          />

          <EditorAttachedObjectsPanel
            linkedObjects={linkedObjects}
            searchResultsById={searchResultsById}
            onLinkedObjectsChange={handleLinkedObjectsChangeWithSave}
            onObjectLinked={handleObjectLinkedFromEditor}
            onOpenCreateObject={() => void handleOpenCreateObject()}
          />
        </div>

        <div className="min-w-0 self-start">
          <LastDraftsSidebar drafts={shownSidebarDrafts} />
        </div>
      </div>

      <EditorPublishDock
        statusLine={dockStatus.line}
        statusWarning={dockStatus.warning}
        canPreview={canPreview}
        canPublish={canPublish}
        legalAccepted={legalAccepted}
        onLegalAcceptedChange={(next) => {
          setLegalAccepted(next);
          if (next) {
            setPublishError(null);
          }
        }}
        publishPhase={publishPhase}
        busy={publishBusy}
        publishError={publishError}
        onPreview={() => setPreviewOpen(true)}
        onPublish={() => void publish()}
      />

      <EditorPostPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        username={username}
        title={title}
        bodyLexicalJson={body}
        linkedObjects={linkedObjects}
        searchResultsById={searchResultsById}
      />

      <EditorCreateObjectModal
        open={createObjectOpen}
        onClose={() => setCreateObjectOpen(false)}
        username={username}
        onCreated={attachReturnedObject}
      />
    </main>
  );
}
