/**
 * @jest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';

import { moderationSessionStore } from '../../application/moderation-session.store';
import { useContentModeration } from './use-content-moderation';

const mockBroadcast = jest.fn();
const mockRouterRefresh = jest.fn();
const mockRevalidateModeration = jest.fn();
const mockAwaitTrxConfirmation = jest.fn();

jest.mock('@/config/odl-network-provider', () => ({
  useOslCustomJsonId: () => 'osl-testnet',
}));

jest.mock('@/i18n/providers/i18n-provider', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: 'en-US' }),
}));

jest.mock('@/modules/auth', () => ({
  getWalletFacade: () => ({ broadcast: mockBroadcast }),
  useHydrateWalletProvider: jest.fn(),
}));

jest.mock('@/modules/notifications', () => ({
  awaitTrxConfirmation: (...args: unknown[]) => mockAwaitTrxConfirmation(...args),
}));

jest.mock('@/shared/infrastructure/query/revalidate-after-broadcast.server', () => ({
  revalidateModerationAfterBroadcast: (...args: unknown[]) => mockRevalidateModeration(...args),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mockRouterRefresh }),
}));

const TARGET = { author: 'alice', permlink: 'p1' };

type BroadcastInput = { operations: { id: string; json: string; required_posting_auths: string[] }[] };

function broadcastOperation(call = 0) {
  const input = mockBroadcast.mock.calls[call][0] as BroadcastInput;
  expect(input.operations).toHaveLength(1);
  const [operation] = input.operations;
  return { ...operation, json: JSON.parse(operation.json) as unknown };
}

describe('useContentModeration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    moderationSessionStore.reset();
    mockBroadcast.mockResolvedValue({ transactionId: 'tx-1' });
    mockAwaitTrxConfirmation.mockResolvedValue(undefined);
    mockRevalidateModeration.mockResolvedValue(undefined);
  });

  it('hides the post right after the wallet accepts the post_hide event', async () => {
    const { result } = renderHook(() => useContentModeration(TARGET, 'bob'));
    expect(result.current.hidden).toBe(false);

    act(() => result.current.hide());

    await waitFor(() => expect(result.current.hidden).toBe(true));
    const operation = broadcastOperation();
    expect(operation.id).toBe('osl-testnet');
    expect(operation.required_posting_auths).toEqual(['bob']);
    expect(operation.json).toEqual({
      events: [
        {
          action: 'post_hide',
          v: 1,
          payload: { author: 'alice', permlink: 'p1', action: 'hide' },
        },
      ],
    });
    await waitFor(() => expect(mockRouterRefresh).toHaveBeenCalledTimes(1));
    expect(mockRevalidateModeration).toHaveBeenCalledWith({ author: 'alice', permlink: 'p1' });
    expect(result.current.error).toBeNull();
  });

  it('mutes the author only after the confirmation', async () => {
    const { result } = renderHook(() => useContentModeration(TARGET, 'bob'));

    act(() => result.current.requestMute());
    expect(result.current.muteConfirmOpen).toBe(true);
    expect(mockBroadcast).not.toHaveBeenCalled();

    act(() => result.current.confirmMute());

    await waitFor(() => expect(result.current.authorMuted).toBe(true));
    expect(result.current.muteConfirmOpen).toBe(false);
    const operation = broadcastOperation();
    expect(operation.id).toBe('follow');
    expect(operation.required_posting_auths).toEqual(['bob']);
    expect(operation.json).toEqual([
      'follow',
      { follower: 'bob', following: 'alice', what: ['ignore'] },
    ]);
    await waitFor(() =>
      expect(mockRevalidateModeration).toHaveBeenCalledWith({ author: 'alice' }),
    );
  });

  it('broadcasts nothing when the mute is cancelled', () => {
    const { result } = renderHook(() => useContentModeration(TARGET, 'bob'));

    act(() => result.current.requestMute());
    act(() => result.current.cancelMute());

    expect(result.current.muteConfirmOpen).toBe(false);
    expect(mockBroadcast).not.toHaveBeenCalled();
    expect(result.current.authorMuted).toBe(false);
  });

  it('keeps the post and reports the error when the broadcast is rejected', async () => {
    mockBroadcast.mockRejectedValue(new Error('user cancelled'));
    const { result } = renderHook(() => useContentModeration(TARGET, 'bob'));

    act(() => result.current.hide());

    await waitFor(() => expect(result.current.error).toBe('moderation_action_failed'));
    expect(result.current.hidden).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(mockRevalidateModeration).not.toHaveBeenCalled();
    expect(mockRouterRefresh).not.toHaveBeenCalled();
  });

  it('refreshes the host surface and reports back once the broadcast settled', async () => {
    const revalidate = jest.fn().mockResolvedValue(undefined);
    const onSettled = jest.fn();
    const { result } = renderHook(() =>
      useContentModeration(TARGET, 'bob', { revalidate, onSettled }),
    );

    act(() => result.current.hide());

    await waitFor(() => expect(onSettled).toHaveBeenCalledTimes(1));
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(mockRouterRefresh).toHaveBeenCalledTimes(1);
  });

  it('does nothing for a guest', () => {
    const { result } = renderHook(() => useContentModeration(TARGET, null));

    act(() => result.current.hide());

    expect(mockBroadcast).not.toHaveBeenCalled();
    expect(result.current.hidden).toBe(false);
  });
});
