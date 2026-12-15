'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import { useOslCustomJsonId } from '@/config/odl-network-provider';
import { useI18n } from '@/i18n/providers/i18n-provider';
import { getWalletFacade, useHydrateWalletProvider } from '@/modules/auth';
import { awaitTrxConfirmation } from '@/modules/notifications';
import { refreshAfterBroadcast } from '@/shared/infrastructure/query/refresh-after-broadcast';
import { revalidateModerationAfterBroadcast } from '@/shared/infrastructure/query/revalidate-after-broadcast.server';

import { buildModerationOperation } from '../../application/build-moderation-operation';
import { moderationSessionStore } from '../../application/moderation-session.store';
import type { ModerationAction } from '../../domain/moderation-action';

export type ModerationBroadcastOptions = {
  /** Extra cache reset of the host surface (e.g. the feeds of an object page). */
  revalidate?: () => Promise<void>;
  /** Runs once the indexer has read the broadcast (or the wait timed out) and caches are reset. */
  onSettled?: () => void;
};

export type ModerationBroadcastControls = {
  pending: boolean;
  error: string | null;
  /** Resolves `true` when the wallet accepted the broadcast. */
  run: (action: ModerationAction) => Promise<boolean>;
};

function revalidateTarget(action: ModerationAction): { author: string; permlink?: string } {
  return 'permlink' in action
    ? { author: action.author, permlink: action.permlink }
    : { author: action.account };
}

/**
 * Hide / unhide / mute / unmute as the signed-in account: one `custom_json`, the session record
 * right after the wallet accepts it, cache reset after the indexer confirms.
 */
export function useModerationBroadcast(
  currentUsername: string | null,
  options: ModerationBroadcastOptions = {},
): ModerationBroadcastControls {
  useHydrateWalletProvider();
  const router = useRouter();
  const { t } = useI18n();
  const oslCustomJsonId = useOslCustomJsonId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { revalidate, onSettled } = options;

  const run = useCallback(
    async (action: ModerationAction): Promise<boolean> => {
      const actor = currentUsername?.trim();
      if (!actor || pending) {
        return false;
      }
      setPending(true);
      setError(null);
      try {
        const { transactionId } = await getWalletFacade().broadcast({
          operations: [buildModerationOperation(action, actor, oslCustomJsonId)],
        });
        moderationSessionStore.record(action, actor);
        void awaitTrxConfirmation(transactionId).finally(() => {
          void refreshAfterBroadcast(router, async () => {
            await revalidateModerationAfterBroadcast(revalidateTarget(action));
            await revalidate?.();
          }).finally(() => onSettled?.());
        });
        return true;
      } catch {
        setError(t('moderation_action_failed'));
        return false;
      } finally {
        setPending(false);
      }
    },
    [currentUsername, onSettled, oslCustomJsonId, pending, revalidate, router, t],
  );

  return { pending, error, run };
}
