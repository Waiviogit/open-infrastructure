'use client';

import { useId } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { AppModal, AppModalCloseButton } from '@/shared/presentation';

export type MuteAccountConfirmModalProps = {
  open: boolean;
  account: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

/** Confirms a mute: every post and comment of the account disappears for the viewer. */
export function MuteAccountConfirmModal({
  open,
  account,
  pending,
  onClose,
  onConfirm,
}: MuteAccountConfirmModalProps) {
  const { t } = useI18n();
  const titleId = useId();

  return (
    <AppModal open={open} onClose={onClose} labelledBy={titleId} panelClassName="p-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 id={titleId} className="text-section font-weight-strong text-fg">
          {t('moderation_mute_confirm_title', { account })}
        </h2>
        <AppModalCloseButton onClose={onClose} ariaLabel={t('close')} />
      </div>
      <p className="mb-4 text-body-sm text-muted">
        {t('moderation_mute_confirm_body', { account })}
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          className="rounded-btn px-4 py-2 text-body-sm text-fg hover:bg-surface-control disabled:opacity-50"
          disabled={pending}
          onClick={onClose}
        >
          {t('cancel')}
        </button>
        <button
          type="button"
          className="rounded-btn bg-error px-4 py-2 text-body-sm font-weight-label text-error-fg disabled:opacity-50"
          disabled={pending}
          onClick={onConfirm}
        >
          {t('mute')}
        </button>
      </div>
    </AppModal>
  );
}
