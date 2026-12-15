import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { getRequestLocale } from '@/i18n/runtime/get-request-locale';
import { loadMessages } from '@/i18n/runtime/load-messages';
import { MutedUsersPageClient } from '@/modules/moderation';
import { fetchUserMutedAccounts } from '@/modules/moderation/server';
import { createCookieAuthContextProvider } from '@/shared/infrastructure/auth/cookie-auth-context-provider';
import { TitledListSkeleton } from '@/shared/presentation';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getRequestLocale();
  const messages = await loadMessages(locale);
  return {
    title: messages.muted_users,
    robots: { index: false, follow: false },
  };
}

async function MutedUsersContent() {
  const user = await createCookieAuthContextProvider().getUser();
  if (!user) {
    redirect('/sign-in');
  }
  const page = await fetchUserMutedAccounts(user.username, null);
  if (!page) {
    const messages = await loadMessages(await getRequestLocale());
    return (
      <p role="alert" className="text-body text-fg-muted">
        {messages.moderation_list_load_error}
      </p>
    );
  }
  return <MutedUsersPageClient username={user.username} initialPage={page} />;
}

export default function MutedUsersPage() {
  return (
    <Suspense fallback={<TitledListSkeleton label="Loading muted users" />}>
      <MutedUsersContent />
    </Suspense>
  );
}
