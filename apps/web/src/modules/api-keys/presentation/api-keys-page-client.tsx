'use client';

import { useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { PlusIcon, TrashIcon } from '@/icons';

import { API_KEY_HEADER_NAME } from '../domain/api-keys.constants';
import type { ApiKey, ApiKeyList, CreatedApiKey, RateLimitStatus } from '../domain/api-key.types';
import { ApiKeyCreateModal } from './api-key-create-modal';
import { ApiKeyCreatedDate } from './api-key-created-date';
import { ApiKeyRevealModal } from './api-key-reveal-modal';
import { ApiKeyRevokeModal } from './api-key-revoke-modal';
import { ApiKeysQuota } from './api-keys-quota';

export type ApiKeysPageClientProps = {
  initialKeys: ApiKeyList;
  status: RateLimitStatus | null;
};

function withoutSecret({ keyId, preview, label, createdAt }: CreatedApiKey): ApiKey {
  return { keyId, preview, label, createdAt };
}

/** Lists, creates and revokes the signed-in account's API keys. */
export function ApiKeysPageClient({ initialKeys, status }: ApiKeysPageClientProps) {
  const { t } = useI18n();
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys.items);
  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);
  const atLimit = keys.length >= initialKeys.maxActive;

  function handleCreated(key: CreatedApiKey) {
    setKeys((current) => [withoutSecret(key), ...current]);
    setCreateOpen(false);
    setCreated(key);
  }

  function handleRevoked(keyId: string) {
    setKeys((current) => current.filter((key) => key.keyId !== keyId));
    setRevokeTarget(null);
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="font-display text-section text-heading leading-display">{t('api_keys')}</h1>
        <p className="mt-2 max-w-container-narrow text-body text-fg-secondary">
          {t('api_keys_subtitle')}
        </p>
        <p className="mt-1 max-w-container-narrow text-body-sm text-fg-tertiary">
          {t('api_keys_usage_hint', { header: API_KEY_HEADER_NAME })}
        </p>
      </header>

      <ApiKeysQuota status={status} />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-fg-secondary">
          {t('api_keys_active_count', {
            active: String(keys.length),
            max: String(initialKeys.maxActive),
          })}
        </p>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          disabled={atLimit}
          className="inline-flex items-center gap-1 rounded-btn bg-accent px-4 py-2 text-body-sm font-weight-label text-accent-fg disabled:cursor-not-allowed disabled:opacity-50"
        >
          <PlusIcon size={14} />
          {t('api_keys_create')}
        </button>
      </div>
      {atLimit ? (
        <p className="mb-4 text-caption text-fg-tertiary">{t('api_keys_limit_reached')}</p>
      ) : null}

      {keys.length === 0 ? (
        <p className="text-body text-fg-secondary">{t('api_keys_empty')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {keys.map((key) => (
            <li
              key={key.keyId}
              className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-card-padding shadow-card"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-weight-label text-body text-fg">{key.label}</p>
                <p className="mt-1 flex flex-wrap gap-x-3 text-caption text-fg-tertiary">
                  <span className="font-mono">{key.preview}</span>
                  <span>
                    {t('api_keys_col_created')}: <ApiKeyCreatedDate iso={key.createdAt} />
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRevokeTarget(key)}
                aria-label={`${t('api_keys_revoke')}: ${key.label}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-btn px-3 py-1.5 font-label text-body-sm text-error hover:bg-error/10"
              >
                <TrashIcon size={14} />
                {t('api_keys_revoke')}
              </button>
            </li>
          ))}
        </ul>
      )}

      <ApiKeyCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />
      <ApiKeyRevealModal apiKey={created} onClose={() => setCreated(null)} />
      <ApiKeyRevokeModal
        target={revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onRevoked={handleRevoked}
      />
    </div>
  );
}
