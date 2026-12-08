/**
 * @jest-environment jsdom
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { I18nProvider } from '@/i18n/providers/i18n-provider';

import { WalletDepositModal } from './wallet-deposit-modal';

const mockOpenModal = jest.fn();
const mockDepositInstructionBroadcast = jest.fn();
const mockFetchDepositList = jest.fn();
const mockFetchDepositAddress = jest.fn();

jest.mock('@/shared/presentation', () => {
  const modal = jest.requireActual<typeof import('@/shared/presentation/components/app-modal')>(
    '@/shared/presentation/components/app-modal',
  );
  return {
    AppModal: modal.AppModal,
    AppModalCloseButton: modal.AppModalCloseButton,
    APP_MODAL_Z_INDEX: modal.APP_MODAL_Z_INDEX,
    AppLoader: () => null,
  };
});

jest.mock('./wallet-modal-context', () => ({
  useWalletModal: () => ({ openModal: mockOpenModal, closeModal: jest.fn(), modal: null }),
}));

jest.mock('../../hooks/use-deposit-instruction-broadcast', () => ({
  useDepositInstructionBroadcast: () => ({
    broadcast: (...args: unknown[]) => mockDepositInstructionBroadcast(...args),
    pending: false,
    error: null,
    clearError: jest.fn(),
  }),
}));

jest.mock('../../../infrastructure/clients/engine-swap.client', () => ({
  fetchEngineDepositList: (...args: unknown[]) => mockFetchDepositList(...args),
  fetchEngineDepositAddress: (...args: unknown[]) => mockFetchDepositAddress(...args),
}));

const DEPOSIT_LIST = {
  account: 'alice',
  tokens: [
    { symbol: 'HIVE', displayName: 'HIVE', swapSymbol: 'SWAP.HIVE', pairLabel: 'HIVE -> SWAP.HIVE' },
    { symbol: 'HBD', displayName: 'HBD', swapSymbol: 'SWAP.HBD', pairLabel: 'HBD -> SWAP.HBD' },
  ],
};

const HBD_ROUTING = {
  symbol: 'HBD',
  account: 'graphene-swap',
  memo: 'SWAP.HBD alice',
  address: null,
  pair: 'HBD -> SWAP.HBD (1.0000 SWAP.HBD per HBD)',
  exRate: 1,
};

const HIVE_ROUTING = {
  symbol: 'HIVE',
  account: 'honey-swap',
  memo: 'hivepegged-buy',
  address: null,
  pair: 'HIVE -> SWAP.HIVE (1.0000 SWAP.HIVE per HIVE)',
  exRate: 1,
};

function renderModal(messages: Record<string, string>) {
  return (
    <I18nProvider locale="en-US" messages={messages}>
      <WalletDepositModal open onClose={() => undefined} account="alice" state={{ kind: 'deposit' }} />
    </I18nProvider>
  );
}

const messages = () => ({ continue: 'Continue', deposit: 'Deposit' });

async function pickHbd() {
  const select = await screen.findByRole('combobox');
  await waitFor(() => expect(select).not.toBeDisabled());
  fireEvent.change(select, { target: { value: 'HBD' } });
  await screen.findByRole('button', { name: 'Continue' });
  return select;
}

describe('WalletDepositModal', () => {
  beforeEach(() => {
    mockOpenModal.mockReset();
    mockDepositInstructionBroadcast.mockReset();
    mockFetchDepositList.mockReset().mockResolvedValue(DEPOSIT_LIST);
    mockFetchDepositAddress
      .mockReset()
      .mockImplementation((_account: string, symbol: string) =>
        Promise.resolve(symbol === 'HBD' ? HBD_ROUTING : HIVE_ROUTING),
      );
  });

  it('keeps the chosen asset when the translator changes (router.refresh)', async () => {
    const view = render(renderModal(messages()));
    const select = await pickHbd();

    view.rerender(renderModal(messages()));

    await waitFor(() => expect(select).toHaveValue('HBD'));
    expect(mockFetchDepositList).toHaveBeenCalledTimes(1);
  });

  it('signs nothing on Continue and hands the shown instructions to the transfer', async () => {
    render(renderModal(messages()));
    await pickHbd();

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(mockDepositInstructionBroadcast).not.toHaveBeenCalled();
    expect(mockOpenModal).toHaveBeenCalledWith({
      kind: 'transfer',
      asset: 'HBD',
      presetTo: 'graphene-swap',
      presetMemo: 'SWAP.HBD alice',
      lockAsset: true,
      lockRecipient: true,
      depositInstruction: {
        destination: 'alice',
        symbolIn: 'HBD',
        symbolOut: 'SWAP.HBD',
        pair: 'HBD -> SWAP.HBD (1.0000 SWAP.HBD per HBD)',
        exRate: 1,
        memo: 'SWAP.HBD alice',
        depositAccount: 'graphene-swap',
        address: null,
      },
    });
  });
});
