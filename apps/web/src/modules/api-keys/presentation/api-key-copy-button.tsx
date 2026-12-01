'use client';

import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { CheckIcon, CopyIcon } from '@/icons';

const COPIED_RESET_MS = 2000;

export function ApiKeyCopyButton({ value }: { value: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex shrink-0 items-center gap-1 rounded-btn border border-border bg-surface px-3 py-2 font-label text-body-sm text-fg hover:bg-surface-control"
    >
      {copied ? (
        <CheckIcon size={14} className="text-success" />
      ) : (
        <CopyIcon size={14} />
      )}
      {copied ? t('copy_button_copied') : t('copy_button')}
    </button>
  );
}
