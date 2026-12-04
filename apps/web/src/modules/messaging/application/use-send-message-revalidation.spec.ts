/**
 * @jest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';

import { revalidateMessagingAfterBroadcast } from '@/shared/infrastructure/query/revalidate-after-broadcast.server';

import { useSendEncryptedMessage } from './use-send-encrypted-message';
import { useSendMessage } from './use-send-message';

const mockBroadcast = jest.fn();

// jsdom has no TextEncoder; the size cap itself is covered in hive-broadcast.
jest.mock('@opden-data-layer/hive-broadcast', () => ({
  ...jest.requireActual('@opden-data-layer/hive-broadcast'),
  exceedsHiveCustomJsonLimit: () => false,
}));

jest.mock('@/config/odl-network-provider', () => ({
  useOslCustomJsonId: () => 'osl-testnet',
}));

jest.mock('@/modules/auth', () => ({
  getWalletFacade: () => ({ broadcast: mockBroadcast }),
  useHydrateWalletProvider: jest.fn(),
}));

jest.mock('@/modules/notifications', () => ({
  awaitTrxConfirmation: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/shared/infrastructure/query/refresh-after-broadcast', () => ({
  refreshAfterBroadcast: async (_router: unknown, revalidate: () => Promise<void>) => {
    await revalidate();
  },
}));

jest.mock('@/shared/infrastructure/query/revalidate-after-broadcast.server', () => ({
  revalidateMessagingAfterBroadcast: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../infrastructure/messaging.actions', () => ({
  markChannelReadAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: jest.fn() }),
}));

const ENCRYPTED_INPUT = {
  ciphertext: '#cipher',
  mode: 'memo' as const,
  to: 'bob',
};

describe('message sends refresh the open thread', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockBroadcast.mockResolvedValue({ transactionId: 'tx-1' });
  });

  it('plain send invalidates the channel messages, not only the channel list', async () => {
    const { result } = renderHook(() =>
      useSendMessage({ viewerUsername: 'alice', revalidateAccountName: 'alice' }),
    );

    await act(async () => {
      await result.current.sendMessage({ channelId: 'dm-abc' }, 'hello');
    });

    expect(revalidateMessagingAfterBroadcast).toHaveBeenCalledWith('alice', 'dm-abc');
  });

  it('encrypted send invalidates the channel messages, not only the channel list', async () => {
    const { result } = renderHook(() =>
      useSendEncryptedMessage({ viewerUsername: 'alice', revalidateAccountName: 'alice' }),
    );

    await act(async () => {
      await result.current.sendEncryptedMessage({ channelId: 'dm-abc' }, ENCRYPTED_INPUT);
    });

    expect(revalidateMessagingAfterBroadcast).toHaveBeenCalledWith('alice', 'dm-abc');
  });

  it('first message to a peer refreshes the channel list (the draft resolves to its channel)', async () => {
    const { result } = renderHook(() =>
      useSendMessage({ viewerUsername: 'alice', revalidateAccountName: 'alice' }),
    );

    await act(async () => {
      await result.current.sendMessage({ peer: 'bob' }, 'hello');
    });

    expect(revalidateMessagingAfterBroadcast).toHaveBeenCalledWith('alice', undefined);
  });
});
