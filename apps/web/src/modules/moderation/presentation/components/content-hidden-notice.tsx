'use client';

import Link from 'next/link';

import { useI18n } from '@/i18n/providers/i18n-provider';

import { HIDDEN_POSTS_PATH, MUTED_USERS_PATH } from '../../domain/moderation-paths';

export type ContentHiddenNoticeProps =
  | { reason: 'hidden' }
  | { reason: 'muted'; account: string }
  | { reason: 'governance' };

const NOTICE_CLASS = 'rounded-card border border-border bg-surface/80 p-card-padding';

/**
 * Shown in place of content the viewer hid, content of an account the viewer muted (both with a
 * link to the settings tab that undoes it), or the feeds of an account muted by moderators.
 */
export function ContentHiddenNotice(props: ContentHiddenNoticeProps) {
  const { t } = useI18n();

  if (props.reason === 'governance') {
    return (
      <section className={NOTICE_CLASS} role="status">
        <p className="text-body-sm text-fg-secondary">{t('profile_muted_by_governance')}</p>
      </section>
    );
  }
  const muted = props.reason === 'muted';

  return (
    <section className={NOTICE_CLASS} role="status">
      <p className="text-body-sm text-fg-secondary">
        {muted
          ? t('moderation_account_muted', { account: props.account })
          : t('moderation_post_hidden')}
      </p>
      <Link
        href={muted ? MUTED_USERS_PATH : HIDDEN_POSTS_PATH}
        className="mt-2 inline-block text-body-sm text-link hover:underline"
      >
        {t(muted ? 'muted_users' : 'hidden_posts')}
      </Link>
    </section>
  );
}
