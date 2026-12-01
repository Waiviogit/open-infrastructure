'use client';

import { useI18n } from '@/i18n/providers/i18n-provider';

import type { RateLimitStatus } from '../domain/api-key.types';

/** Shared quota of all the account's keys (query-api counters). */
export function ApiKeysQuota({ status }: { status: RateLimitStatus | null }) {
  const { t, locale } = useI18n();
  const number = new Intl.NumberFormat(locale);

  return (
    <section
      aria-labelledby="api-keys-quota-title"
      className="mb-6 rounded-card border border-border bg-surface p-card-padding"
    >
      <h2 id="api-keys-quota-title" className="mb-2 font-label text-body-sm font-weight-strong text-fg">
        {t('api_keys_quota_title')}
      </h2>
      {status ? (
        <ul className="flex flex-col gap-1 text-body-sm text-fg-secondary">
          <li>
            {t('api_keys_quota_minute', {
              used: number.format(status.usage?.minute ?? 0),
              limit: number.format(status.limits.perMinute),
            })}
          </li>
          <li>
            {t('api_keys_quota_day', {
              used: number.format(status.usage?.day ?? 0),
              limit: number.format(status.limits.perDay),
            })}
          </li>
        </ul>
      ) : (
        <p className="text-body-sm text-fg-secondary">{t('api_keys_quota_unavailable')}</p>
      )}
    </section>
  );
}
