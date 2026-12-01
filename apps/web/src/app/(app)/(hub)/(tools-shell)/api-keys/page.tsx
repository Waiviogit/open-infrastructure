import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { getRequestLocale } from '@/i18n/runtime/get-request-locale';
import { loadMessages } from '@/i18n/runtime/load-messages';
import { ApiKeysPageClient } from '@/modules/api-keys';
import { loadApiKeysPageData } from '@/modules/api-keys/server';
import { createCookieAuthContextProvider } from '@/shared/infrastructure/auth/cookie-auth-context-provider';
import { TitledListSkeleton } from '@/shared/presentation';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);
  return {
    title: messages.api_keys,
    robots: { index: false, follow: false },
  };
}

async function ApiKeysContent() {
  const user = await createCookieAuthContextProvider().getUser();
  if (!user) {
    redirect('/sign-in');
  }
  const { keys, status } = await loadApiKeysPageData();
  if (!keys) {
    const messages = await loadMessages(await getRequestLocale());
    return (
      <p role="alert" className="text-body text-fg-muted">
        {messages.api_keys_load_error}
      </p>
    );
  }
  return <ApiKeysPageClient initialKeys={keys} status={status} />;
}

export default function ApiKeysPage() {
  return (
    <Suspense fallback={<TitledListSkeleton label="Loading API keys" />}>
      <ApiKeysContent />
    </Suspense>
  );
}
