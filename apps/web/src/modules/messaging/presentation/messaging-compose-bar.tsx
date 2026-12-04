'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { useIpfsContentBaseUrl } from '@/config/ipfs-content-base-provider';
import { editorBodyToMarkdown, LexicalPostEditor } from '@/modules/editor';
import { useI18n } from '@/i18n/providers/i18n-provider';
import { AppModal, AppModalCloseButton } from '@/shared/presentation';

import { useMessagingEncryptSend } from '../application/use-messaging-encrypt-send';
import type { SendEncryptedMessageInput } from '../domain/messaging.types';
import {
  canSendMessageBody,
  readEncryptLockState,
  shouldShowPlainSendDisclaimer,
  writeEncryptLockCookie,
  writeEncryptLockEnabled,
} from '../domain/messaging.helpers';
import { MESSAGING_COMPOSE_FOOTER_SHELL_CLASS } from './messaging-layout.constants';
import { EncryptedSendModal } from './encrypted-send-modal';
import { LockIcon, LockOpenIcon, SendHorizontalIcon } from '@/icons';
import {
  PlainSendDisclaimerModal,
} from './plain-send-disclaimer-modal';

import type { MessagingComposeIntent } from '../domain/messaging.types';
import { MessagingComposeIntentStrip } from './messaging-compose-intent-strip';

export type MessagingComposeBarProps = {
  channelKind: 'direct' | 'group' | 'object';
  peer?: string | null;
  members?: string[];
  viewerUsername: string | null;
  hasPriorMessages?: boolean;
  disabled?: boolean;
  pending?: boolean;
  pendingEncrypted?: boolean;
  composeIntent?: MessagingComposeIntent;
  onDismissComposeIntent?: () => void;
  initialBody?: string;
  sendAriaLabel?: string;
  editorKey?: number;
  /** SSR cookie hint so the lock icon matches localStorage before hydration. */
  initialEncryptEnabled?: boolean;
  /**
   * The last send was refused before broadcast: its op is over the Hive `custom_json` size cap.
   * Shown until the body changes.
   */
  bodyTooLong?: boolean;
  onSendPlain: (body: string) => boolean | void | Promise<boolean | void>;
  onSendEncrypted: (input: SendEncryptedMessageInput) => boolean | void | Promise<boolean | void>;
  onRequireLogin?: () => void;
};

export function MessagingComposeBar({
  channelKind,
  peer = null,
  members = [],
  viewerUsername,
  hasPriorMessages = true,
  disabled = false,
  pending = false,
  pendingEncrypted = false,
  composeIntent = null,
  onDismissComposeIntent,
  initialBody,
  sendAriaLabel: sendAriaLabelOverride,
  editorKey: editorKeyProp,
  initialEncryptEnabled = false,
  bodyTooLong = false,
  onSendPlain,
  onSendEncrypted,
  onRequireLogin,
}: MessagingComposeBarProps) {
  const { t } = useI18n();
  const contentBaseUrl = useIpfsContentBaseUrl();
  const [bodyLexicalJson, setBodyLexicalJson] = useState('');
  const [internalEditorKey, setInternalEditorKey] = useState(0);
  const editorKey = `${editorKeyProp ?? 0}-${internalEditorKey}`;
  const [encryptEnabled, setEncryptEnabled] = useState(initialEncryptEnabled);
  const [submitPending, setSubmitPending] = useState(false);
  const submitLockRef = useRef(false);
  const [plainDisclaimerOpen, setPlainDisclaimerOpen] = useState(false);
  const [encryptModalOpen, setEncryptModalOpen] = useState(false);
  const [keychainGateOpen, setKeychainGateOpen] = useState(false);
  const [pendingPlainBody, setPendingPlainBody] = useState<string | null>(null);
  const [encryptRecipient, setEncryptRecipient] = useState('');
  const [attemptedBody, setAttemptedBody] = useState<string | null>(null);
  const {
    keychainMemoAvailable,
    probePending,
    ensureMemoKeyProbed,
    buildEncryptedMessage,
  } = useMessagingEncryptSend(viewerUsername);

  const viewer = viewerUsername?.trim() ?? '';

  useLayoutEffect(() => {
    if (!viewer) {
      setEncryptEnabled(false);
      return;
    }
    const enabled = readEncryptLockState(viewer).enabled;
    setEncryptEnabled(enabled);
    writeEncryptLockCookie(viewer, enabled);
  }, [viewer]);

  const persistEncryptEnabled = useCallback(
    (value: boolean) => {
      setEncryptEnabled(value);
      if (viewer) {
        writeEncryptLockEnabled(viewer, value);
      }
    },
    [viewer],
  );

  const memberOptions = useMemo(() => {
    const needle = viewer.toLowerCase();
    return members
      .map((account) => account.trim())
      .filter((account) => account.length > 0 && account.toLowerCase() !== needle);
  }, [members, viewer]);

  const markdownBody = useMemo(
    () => editorBodyToMarkdown(bodyLexicalJson, contentBaseUrl),
    [bodyLexicalJson, contentBaseUrl],
  );

  const resolvedEncryptRecipient = useMemo(() => {
    if (channelKind === 'direct') {
      return (peer ?? encryptRecipient).trim();
    }
    return encryptRecipient.trim();
  }, [channelKind, encryptRecipient, peer]);

  const sending = pending || pendingEncrypted || submitPending;
  const canSend = canSendMessageBody(markdownBody) && !sending;
  const showBodyTooLong = bodyTooLong && attemptedBody === markdownBody;
  const lockDisabled = sending || probePending || disabled;
  const hideEncryptToggle = composeIntent?.mode === 'reply' || composeIntent?.mode === 'edit';
  const idleSendLabel = sendAriaLabelOverride ?? t('messaging_send');
  const sendAriaLabel = sending ? t('messaging_sending') : idleSendLabel;

  const resetEditor = useCallback(() => {
    setBodyLexicalJson('');
    setInternalEditorKey((key) => key + 1);
  }, []);

  const endSubmit = useCallback(() => {
    submitLockRef.current = false;
    setSubmitPending(false);
  }, []);

  const beginSubmit = useCallback(() => {
    if (submitLockRef.current || pending || pendingEncrypted) {
      return false;
    }
    submitLockRef.current = true;
    setSubmitPending(true);
    return true;
  }, [pending, pendingEncrypted]);

  const runTrackedSend = useCallback(
    async (work: () => Promise<void>) => {
      if (!beginSubmit()) {
        return;
      }
      try {
        await work();
      } catch {
        // A thrown send leaves the draft and the lock as they were.
      } finally {
        endSubmit();
      }
    },
    [beginSubmit, endSubmit],
  );

  const sendPlain = useCallback(
    async (value: string) => {
      const trimmed = value.trim();
      if (!canSendMessageBody(trimmed)) {
        return;
      }
      if (disabled) {
        onRequireLogin?.();
        return;
      }
      await runTrackedSend(async () => {
        const ok = await onSendPlain(trimmed);
        if (ok !== false) {
          resetEditor();
        }
      });
    },
    [disabled, onRequireLogin, onSendPlain, resetEditor, runTrackedSend],
  );

  const sendEncryptedInline = useCallback(
    async (plaintext: string, recipient: string, oneWayConsent: boolean) => {
      const result = await buildEncryptedMessage({
        body: plaintext,
        recipient,
        viewerUsername: viewer,
        oneWayConsent,
      });
      if (!result.ok) {
        if (result.error === 'consent_required') {
          setEncryptModalOpen(true);
        }
        return;
      }
      const ok = await onSendEncrypted(result.input);
      if (ok !== false) {
        resetEditor();
      }
    },
    [buildEncryptedMessage, onSendEncrypted, resetEditor, viewer],
  );

  const requestSend = useCallback(() => {
    if (sending || submitLockRef.current) {
      return;
    }
    if (!canSendMessageBody(markdownBody)) {
      return;
    }
    if (disabled) {
      onRequireLogin?.();
      return;
    }
    setAttemptedBody(markdownBody);

    if (encryptEnabled && !hideEncryptToggle) {
      const recipient = resolvedEncryptRecipient;
      if (!recipient) {
        setEncryptModalOpen(true);
        return;
      }
      if (channelKind !== 'direct' || !keychainMemoAvailable) {
        setEncryptModalOpen(true);
        return;
      }
      void runTrackedSend(async () => {
        const memoOk = await ensureMemoKeyProbed();
        if (!memoOk) {
          setEncryptModalOpen(true);
          return;
        }
        await sendEncryptedInline(markdownBody, recipient, false);
      });
      return;
    }

    if (shouldShowPlainSendDisclaimer(hasPriorMessages)) {
      setPendingPlainBody(markdownBody);
      setPlainDisclaimerOpen(true);
      return;
    }
    void sendPlain(markdownBody);
  }, [
    channelKind,
    disabled,
    encryptEnabled,
    ensureMemoKeyProbed,
    hasPriorMessages,
    keychainMemoAvailable,
    markdownBody,
    onRequireLogin,
    resolvedEncryptRecipient,
    runTrackedSend,
    sendEncryptedInline,
    sendPlain,
    hideEncryptToggle,
    sending,
  ]);

  const handleEncryptToggle = useCallback(() => {
    if (lockDisabled) {
      return;
    }
    if (!keychainMemoAvailable) {
      setKeychainGateOpen(true);
      return;
    }
    void (async () => {
      const memoOk = await ensureMemoKeyProbed();
      if (!memoOk) {
        persistEncryptEnabled(true);
        return;
      }
      setEncryptEnabled((value) => {
        const next = !value;
        if (viewer) {
          writeEncryptLockEnabled(viewer, next);
        }
        return next;
      });
    })();
  }, [
    ensureMemoKeyProbed,
    keychainMemoAvailable,
    lockDisabled,
    persistEncryptEnabled,
    viewer,
  ]);

  return (
    <>
      <div className={MESSAGING_COMPOSE_FOOTER_SHELL_CLASS}>
        {composeIntent ? (
          <MessagingComposeIntentStrip
            intent={composeIntent}
            onDismiss={() => onDismissComposeIntent?.()}
          />
        ) : null}
        {encryptEnabled && channelKind === 'group' && !hideEncryptToggle ? (
          <select
            value={encryptRecipient}
            onChange={(event) => setEncryptRecipient(event.target.value)}
            className="mb-2 w-full rounded-btn border border-border bg-surface px-3 py-2 text-body-sm"
          >
            <option value="">{t('messaging_encrypt_select_recipient')}</option>
            {memberOptions.map((account) => (
              <option key={account} value={account}>
                {account}
              </option>
            ))}
          </select>
        ) : null}
        {/* Chat-app bar: (+) outside at the bottom start (editor chrome), the field grows upward,
            the lock sits inside at the bottom end and send outside it; buttons stay on the last line. */}
        <div className="flex w-full min-w-0 items-end gap-1.5">
          <div className="relative min-w-0 flex-1">
            <LexicalPostEditor
              key={editorKey}
              variant="compose"
              composeLayout="bar"
              initialBody={initialBody}
              hashObjectSearch={viewer ? { username: viewer, googlePlaces: false } : undefined}
              bodyPlaceholder={t('messaging_write_message')}
              onBodyChange={setBodyLexicalJson}
            />
            {!hideEncryptToggle ? (
              <button
                type="button"
                title={
                  encryptEnabled
                    ? t('messaging_encrypt_toggle_encrypted')
                    : t('messaging_encrypt_toggle_public')
                }
                aria-label={
                  encryptEnabled
                    ? t('messaging_encrypt_toggle_encrypted')
                    : t('messaging_encrypt_toggle_public')
                }
                aria-pressed={encryptEnabled}
                disabled={lockDisabled}
                onClick={handleEncryptToggle}
                className={[
                  'absolute bottom-1 end-0.5 z-[65] flex size-9 shrink-0 items-center justify-center rounded-circle',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
                  'disabled:cursor-not-allowed',
                  encryptEnabled
                    ? 'text-accent'
                    : 'text-fg-tertiary hover:text-fg-secondary',
                ].join(' ')}
              >
                {encryptEnabled ? (
                  <LockIcon className="size-6" />
                ) : (
                  <LockOpenIcon className="size-6" />
                )}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            title={sendAriaLabel}
            aria-label={sendAriaLabel}
            aria-busy={sending}
            disabled={!canSend}
            onClick={requestSend}
            className={[
              'mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-circle bg-accent leading-none text-accent-fg',
              '[&_svg]:block',
              'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
              'disabled:cursor-not-allowed disabled:opacity-50',
            ].join(' ')}
          >
            {sending ? (
              <span
                className="inline-block size-4 animate-spin rounded-circle border-2 border-current border-t-transparent"
                aria-hidden
              />
            ) : (
              <SendHorizontalIcon size={20} />
            )}
          </button>
          {sending ? (
            <span role="status" className="sr-only">
              {t('messaging_sending')}
            </span>
          ) : null}
        </div>
        {showBodyTooLong ? (
          <p role="alert" className="mt-2 text-body-sm text-error">
            {t('messaging_body_too_long')}
          </p>
        ) : null}
      </div>

      <PlainSendDisclaimerModal
        open={plainDisclaimerOpen}
        onClose={() => {
          setPlainDisclaimerOpen(false);
          setPendingPlainBody(null);
        }}
        onConfirm={() => {
          const value = pendingPlainBody ?? markdownBody;
          setPlainDisclaimerOpen(false);
          setPendingPlainBody(null);
          void sendPlain(value);
        }}
      />

      <EncryptedSendModal
        open={encryptModalOpen}
        onClose={() => setEncryptModalOpen(false)}
        channelKind={channelKind}
        peer={peer}
        members={members}
        viewerUsername={viewerUsername}
        body={markdownBody}
        pending={pendingEncrypted}
        onSendEncrypted={async (input) => {
          await runTrackedSend(async () => {
            const ok = await onSendEncrypted(input);
            if (ok !== false) {
              resetEditor();
              setEncryptModalOpen(false);
            }
          });
        }}
      />

      <AppModal
        open={keychainGateOpen}
        onClose={() => setKeychainGateOpen(false)}
        panelClassName="p-4"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-section font-weight-strong text-fg">
            {t('messaging_encrypt_keychain_required_title')}
          </h2>
          <AppModalCloseButton onClose={() => setKeychainGateOpen(false)} ariaLabel={t('close')} />
        </div>
        <p className="text-body-sm text-muted">{t('messaging_encrypt_keychain_required_body')}</p>
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            className="rounded-btn border border-border px-3 py-2 text-body-sm"
            onClick={() => setKeychainGateOpen(false)}
          >
            {t('close')}
          </button>
        </div>
      </AppModal>
    </>
  );
}
