'use client';

import { useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { AppModal, AppModalCloseButton } from '@/shared/presentation';

import type { ApiKey, ApiKeyErrorCode } from '../domain/api-key.types';
import { revokeApiKeyAction } from '../infrastructure/api-keys.actions';
import { apiKeyErrorMessageKey } from './api-key-error-message';

export type ApiKeyRevokeModalProps = {
  /** Key to revoke; `null` keeps the dialog closed. */
  target: ApiKey | null;
  onClose: () => void;
  onRevoked: (keyId: string) => void;
};

export function ApiKeyRevokeModal({ target, onClose, onRevoked }: ApiKeyRevokeModalProps) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiKeyErrorCode | null>(null);
  const titleId = 'api-key-revoke-title';

  function close() {
    if (pending) {
      return;
    }
    setError(null);
    onClose();
  }

  async function confirm() {
    if (!target || pending) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await revokeApiKeyAction(target.keyId);
      // `not_found`: already revoked elsewhere — the key is gone either way.
      if (result.ok || result.error.code === 'not_found') {
        onRevoked(target.keyId);
        return;
      }
      setError(result.error.code);
    } catch {
      setError('network');
    } finally {
      setPending(false);
    }
  }

  return (
    <AppModal open={target !== null} onClose={close} labelledBy={titleId} panelClassName="p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-section font-weight-strong text-fg">
          {t('api_keys_revoke_title')}
        </h2>
        <AppModalCloseButton onClose={close} ariaLabel={t('close')} disabled={pending} />
      </div>
      <p className="mb-4 text-body-sm text-fg-secondary">
        {t('api_keys_revoke_body', { prefix: target?.preview ?? '' })}
      </p>
      {error ? (
        <p role="alert" className="mb-4 text-caption text-error">
          {t(apiKeyErrorMessageKey(error))}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="rounded-btn px-4 py-2 text-body-sm text-fg hover:bg-surface-control disabled:opacity-50"
          disabled={pending}
          onClick={close}
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          className="rounded-btn bg-error px-4 py-2 text-body-sm font-weight-label text-error-fg disabled:opacity-50"
          disabled={pending}
          onClick={() => void confirm()}
        >
          {t('api_keys_revoke')}
        </button>
      </div>
    </AppModal>
  );
}
