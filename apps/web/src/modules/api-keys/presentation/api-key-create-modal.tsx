'use client';

import { useState, type FormEvent } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { AppModal, AppModalCloseButton } from '@/shared/presentation';

import { API_KEY_LABEL_MAX_CHARS } from '../domain/api-keys.constants';
import type { ApiKeyErrorCode, CreatedApiKey } from '../domain/api-key.types';
import { createApiKeyAction } from '../infrastructure/api-keys.actions';
import { apiKeyErrorMessageKey } from './api-key-error-message';

const INPUT_CLASS =
  'w-full rounded-btn border border-border bg-surface px-3 py-2 text-body-sm text-fg placeholder:text-fg-muted disabled:opacity-60';

export type ApiKeyCreateModalProps = {
  open: boolean;
  onClose: () => void;
  onCreated: (key: CreatedApiKey) => void;
};

export function ApiKeyCreateModal({ open, onClose, onCreated }: ApiKeyCreateModalProps) {
  const { t } = useI18n();
  const [label, setLabel] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiKeyErrorCode | null>(null);
  const titleId = 'api-key-create-title';
  const inputId = 'api-key-create-label';

  function close() {
    if (pending) {
      return;
    }
    setLabel('');
    setError(null);
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || label.trim() === '') {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await createApiKeyAction(label);
      if (!result.ok) {
        setError(result.error.code);
        return;
      }
      setLabel('');
      onCreated(result.value);
    } catch {
      setError('network');
    } finally {
      setPending(false);
    }
  }

  return (
    <AppModal open={open} onClose={close} labelledBy={titleId} panelClassName="p-4">
      <form onSubmit={(event) => void submit(event)}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-section font-weight-strong text-fg">
            {t('api_keys_create_title')}
          </h2>
          <AppModalCloseButton onClose={close} ariaLabel={t('close')} disabled={pending} />
        </div>
        <label htmlFor={inputId} className="mb-1 block font-label text-body-sm text-fg">
          {t('api_keys_label')}
        </label>
        <input
          id={inputId}
          type="text"
          value={label}
          maxLength={API_KEY_LABEL_MAX_CHARS}
          placeholder={t('api_keys_label_placeholder')}
          onChange={(event) => setLabel(event.target.value)}
          disabled={pending}
          className={INPUT_CLASS}
          autoComplete="off"
        />
        {error ? (
          <p role="alert" className="mt-2 text-caption text-error">
            {t(apiKeyErrorMessageKey(error))}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-btn px-4 py-2 text-body-sm text-fg hover:bg-surface-control disabled:opacity-50"
            disabled={pending}
            onClick={close}
          >
            {t('cancel')}
          </button>
          <button
            type="submit"
            className="rounded-btn bg-accent px-4 py-2 text-body-sm font-weight-label text-accent-fg disabled:opacity-50"
            disabled={pending || label.trim() === ''}
          >
            {t('api_keys_create')}
          </button>
        </div>
      </form>
    </AppModal>
  );
}
