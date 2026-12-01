'use client';

import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';

/**
 * Creation date in the viewer's time zone. Formatted after mount: the server's time zone
 * differs from the browser's, so a server-rendered date would not hydrate.
 */
export function ApiKeyCreatedDate({ iso }: { iso: string }) {
  const { locale } = useI18n();
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const date = new Date(iso);
    setLabel(
      Number.isNaN(date.getTime())
        ? iso
        : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date),
    );
  }, [iso, locale]);

  return (
    <time dateTime={iso} suppressHydrationWarning>
      {label ?? ' '}
    </time>
  );
}
