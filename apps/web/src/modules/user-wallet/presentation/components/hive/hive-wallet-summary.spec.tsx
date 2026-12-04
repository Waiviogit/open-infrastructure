/**
 * @jest-environment jsdom
 */
import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { I18nProvider } from '@/i18n/providers/i18n-provider';

import { HiveWalletSummary } from './hive-wallet-summary';

const openModal = jest.fn();

jest.mock('../wallet/wallet-modal-context', () => ({
  useWalletModal: () => ({
    openModal,
    closeModal: jest.fn(),
    modal: null,
  }),
}));

jest.mock('../wallet/wallet-delegations-list-modal', () => ({
  WalletDelegationsListModal: () => null,
}));
jest.mock('../wallet/wallet-power-down-progress-modal', () => ({
  WalletPowerDownProgressModal: () => null,
}));
jest.mock('../wallet/wallet-rc-details-modal', () => ({
  WalletRcDetailsModal: () => null,
}));
jest.mock('../wallet/wallet-savings-withdraw-progress-modal', () => ({
  WalletSavingsWithdrawProgressModal: () => null,
}));

jest.mock('../../hooks/use-hive-broadcast', () => ({
  useHiveBroadcast: () => ({
    broadcast: jest.fn(),
    pending: false,
    error: null,
    setError: jest.fn(),
  }),
}));

const messages = {
  transfer: 'Transfer',
  transfer_to_savings_title: 'Transfer to savings',
  wallet_convert_hive_title: 'Convert to HIVE',
  wallet_convert_swap_hbd: 'Convert to SWAP.HBD',
};

const summary = {
  account: 'alice',
  balance: {
    liquidHive: '10',
    hivePower: '100',
    delegationsNetHp: '0',
    rcMax: '1000',
    hiveSavings: '0',
    hbdLiquid: '63.413',
    hbdSavings: '0',
    hbdInterest: '0',
    toWithdrawHp: '0',
    vestingWithdrawRateHp: '0',
  },
  display: {
    liquidHive: '10',
    hivePower: '100',
    delegationsNetHp: '0',
    rcMax: '1k',
    hiveSavings: '0',
    hbdLiquid: '63.413',
    hbdSavings: '0',
    hbdInterest: '0',
    estAccountValueUsd: '90',
  },
  flags: {
    showDelegationsRow: false,
    showPowerDownRow: false,
    showInterestRow: false,
    showHiveSavingsPending: false,
    showHbdSavingsPending: false,
    showRcDelegationsRow: false,
  },
  pendingSavingsWithdrawals: [],
  chain: {
    totalVestingShares: '1000000000 VESTS',
    totalVestingFundSteem: '500000000 HIVE',
  },
  rates: { hiveUsd: 0.25, hbdUsd: 1 },
  pendingRewards: {
    hive: '0.000 HIVE',
    hbd: '0.000 HBD',
    vesting: '0.000000 VESTS',
    display: { hive: '0', hbd: '0', hp: '0' },
    hasRewards: false,
  },
} satisfies ComponentProps<typeof HiveWalletSummary>['summary'];

function renderSummary(canManageWallet: boolean) {
  return render(
    <I18nProvider locale="en-US" messages={messages}>
      <HiveWalletSummary
        summary={summary}
        canManageWallet={canManageWallet}
        accountName="alice"
        defaultAsset="HP"
      />
    </I18nProvider>,
  );
}

function openHbdMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Transfer menu' }));
}

describe('HiveWalletSummary HBD row menu', () => {
  beforeEach(() => {
    openModal.mockClear();
  });

  it('lists convert actions before transfer to savings', () => {
    renderSummary(true);
    openHbdMenu();
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['Convert to HIVE', 'Convert to SWAP.HBD', 'Transfer to savings']);
  });

  it('opens the HBD to HIVE convert modal', () => {
    renderSummary(true);
    openHbdMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Convert to HIVE' }));
    expect(openModal).toHaveBeenCalledWith({ kind: 'convertHive' });
  });

  it('opens the Engine deposit modal with HBD preselected', () => {
    renderSummary(true);
    openHbdMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Convert to SWAP.HBD' }));
    expect(openModal).toHaveBeenCalledWith({ kind: 'deposit', symbol: 'HBD' });
  });

  it('has no HBD actions for a visitor', () => {
    renderSummary(false);
    expect(screen.queryByRole('button', { name: 'Transfer menu' })).toBeNull();
  });
});
