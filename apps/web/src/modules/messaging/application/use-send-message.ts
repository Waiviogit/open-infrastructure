'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  buildOslMessageCreateOp,
  exceedsHiveCustomJsonLimit,
} from '@opden-data-layer/hive-broadcast';

import { useOslCustomJsonId } from '@/config/odl-network-provider';
import { getWalletFacade, useHydrateWalletProvider } from '@/modules/auth';
import { awaitTrxConfirmation } from '@/modules/notifications';
import { refreshAfterBroadcast } from '@/shared/infrastructure/query/refresh-after-broadcast';
import { revalidateMessagingAfterBroadcast } from '@/shared/infrastructure/query/revalidate-after-broadcast.server';

import { buildMessageCreatePayload } from '../domain/messaging.helpers';
import type { SendMessageTarget } from '../domain/messaging.types';
import { markChannelReadAction } from '../infrastructure/messaging.actions';

export function useSendMessage(options: {
  viewerUsername: string | null;
  onRequireLogin?: () => void;
  onSent?: () => void;
  markReadChannelId?: string | null;
  revalidateAccountName?: string | null;
}) {
  useHydrateWalletProvider();
  const oslCustomJsonId = useOslCustomJsonId();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  /** The last send was refused before broadcast: its op is over the Hive `custom_json` size cap. */
  const [bodyTooLong, setBodyTooLong] = useState(false);

  const sendMessage = useCallback(
    async (
      target: SendMessageTarget,
      body: string,
      reply?: { replyTo: string; quoteJson: { author: string; body: string } },
    ) => {
      const account = options.viewerUsername?.trim();
      if (!account) {
        options.onRequireLogin?.();
        return false;
      }
      const trimmed = body.trim();
      if (trimmed.length === 0) {
        return false;
      }
      if (pending) {
        return false;
      }
      setPending(true);
      setBodyTooLong(false);
      try {
        const payload = buildMessageCreatePayload({
          channelId: 'channelId' in target ? target.channelId : undefined,
          peer: 'peer' in target ? target.peer : undefined,
          body: trimmed,
          replyTo: reply?.replyTo,
          quoteJson: reply?.quoteJson,
        });
        const op = buildOslMessageCreateOp({
          id: oslCustomJsonId,
          creator: account,
          payload,
        });
        if (exceedsHiveCustomJsonLimit(op.json)) {
          setBodyTooLong(true);
          return false;
        }
        const { transactionId } = await getWalletFacade().broadcast({
          operations: [op],
        });
        await awaitTrxConfirmation(transactionId);
        const channelId = 'channelId' in target ? target.channelId : options.markReadChannelId;
        if (channelId) {
          const nowUnix = Math.floor(Date.now() / 1000);
          await markChannelReadAction(channelId, nowUnix);
        }
        const revalidateName = options.revalidateAccountName?.trim();
        await refreshAfterBroadcast(router, () =>
          revalidateName
            ? revalidateMessagingAfterBroadcast(revalidateName, channelId ?? undefined)
            : Promise.resolve(),
        );
        options.onSent?.();
        return true;
      } catch {
        return false;
      } finally {
        setPending(false);
      }
    },
    [
      oslCustomJsonId,
      options,
      pending,
      router,
    ],
  );

  return { sendMessage, pending, bodyTooLong };
}
