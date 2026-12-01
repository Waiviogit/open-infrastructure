'use client';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { ModalShell } from '@/shared/presentation';

import type { CreatedApiKey } from '../domain/api-key.types';
import { ApiKeyCopyButton } from './api-key-copy-button';

export type ApiKeyRevealModalProps = {
  /** The key just created; `null` keeps the dialog closed. */
  apiKey: CreatedApiKey | null;
  onClose: () => void;
};

/**
 * Shows the full key once. Backdrop and Escape do not close it, so a stray click
 * cannot lose a key that is never shown again.
 */
export function ApiKeyRevealModal({ apiKey, onClose }: ApiKeyRevealModalProps) {
  const { t } = useI18n();
  const titleId = 'api-key-reveal-title';
  const bodyId = 'api-key-reveal-body';

  return (
    <ModalShell
      open={apiKey !== null}
      onClose={onClose}
      labelledBy={titleId}
      describedBy={bodyId}
      closeOnBackdrop={false}
      closeOnEscape={false}
      maxWidthClass="max-w-lg"
      panelClassName="p-4"
    >
      <h2 id={titleId} className="mb-2 text-section font-weight-strong text-fg">
        {t('api_keys_created_title')}
      </h2>
      <p id={bodyId} className="mb-4 text-body-sm text-fg-secondary">
        {t('api_keys_created_body')}
      </p>
      {apiKey ? (
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
          <code className="min-w-0 flex-1 break-all rounded-btn border border-border bg-surface-control px-3 py-2 font-mono text-caption text-fg">
            {apiKey.key}
          </code>
          <ApiKeyCopyButton value={apiKey.key} />
        </div>
      ) : null}
      <div className="flex justify-end">
        <button
          type="button"
          className="rounded-btn bg-accent px-4 py-2 text-body-sm font-weight-label text-accent-fg"
          onClick={onClose}
        >
          {t('api_keys_done')}
        </button>
      </div>
    </ModalShell>
  );
}
