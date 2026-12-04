'use client';

import { useEffect, useId, useMemo, useState } from 'react';

import {
  buildCollateralizedConvertOp,
  buildConvertOp,
  toHiveUint32RequestId,
} from '@opden-data-layer/hive-broadcast';

import { useI18n } from '@/i18n/providers/i18n-provider';
import { AppModal, AppModalCloseButton } from '@/shared/presentation';

import {
  computeEstimatedHbdFromHiveConvert,
  computeEstimatedHiveFromHbdConvert,
  computeImmediateHbdFromHiveConvert,
  deriveHbdPerHiveFromRates,
} from '../../../domain/hive-convert-hbd';
import {
  hiveWalletFormValidationMessageKey,
  validateHiveWalletAmount,
} from '../../../domain/hive-wallet-form-validation';
import { parseHiveAmount } from '../../../domain/hive-wallet-amount';
import type {
  WalletConvertHbdModalState,
  WalletConvertHiveModalState,
} from '../../../domain/wallet-modal-types';
import { useHiveBroadcast } from '../../hooks/use-hive-broadcast';
import { engineTokenBroadcastErrorMessageKey } from '../../utils/engine-token-broadcast-error-message';
import { WalletModalBalanceLine } from '../shared/wallet-modal-balance-line';
import { WalletModalFieldLabel } from '../shared/wallet-modal-field-label';
import { useWalletBalances } from './wallet-balances-context';
import { WalletAssetAmountField } from './wallet-asset-amount-field';

const ZERO_DISPLAY = '0.00';

export type WalletConvertModalProps = {
  open: boolean;
  onClose: () => void;
  account: string;
  state: WalletConvertHbdModalState | WalletConvertHiveModalState;
};

/**
 * HIVE → HBD (`convertHbd`, `collateralized_convert`) or HBD → HIVE
 * (`convertHive`, `convert`). Both settle after 3.5 days at the feed median.
 */
export function WalletConvertModal({
  open,
  onClose,
  account,
  state,
}: WalletConvertModalProps) {
  const { t } = useI18n();
  const titleId = useId();
  const { hiveSummary } = useWalletBalances();
  const hiveBroadcast = useHiveBroadcast(account);

  const toHive = state.kind === 'convertHive';
  const fromAsset = toHive ? 'HBD' : 'HIVE';
  const toAsset = toHive ? 'HIVE' : 'HBD';

  const [amount, setAmount] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const liquidHive = hiveSummary?.balance.liquidHive ?? '0';
  const liquidHbd = hiveSummary?.balance.hbdLiquid ?? '0';
  const maxAmount = toHive ? liquidHbd : liquidHive;
  const fromAssetOptions = useMemo(
    () => [{ value: fromAsset, label: fromAsset, balance: maxAmount }],
    [fromAsset, maxAmount],
  );
  const toAssetOptions = useMemo(
    () => [
      {
        value: toAsset,
        label: toAsset,
        balance: toHive ? liquidHive : liquidHbd,
      },
    ],
    [toAsset, toHive, liquidHive, liquidHbd],
  );

  useEffect(() => {
    if (!open) {
      return;
    }
    setAmount('');
    setValidationError(null);
    hiveBroadcast.setError(null);
  }, [open, account, state.kind]);

  const parsedAmount = parseHiveAmount(amount);
  const hasAmount = parsedAmount !== null && parsedAmount > 0;
  const hiveUsd = hiveSummary?.rates.hiveUsd ?? 0;
  const hbdUsd = hiveSummary?.rates.hbdUsd ?? 0;

  const estimatedReceive = useMemo(() => {
    if (!hasAmount || parsedAmount === null) {
      return ZERO_DISPLAY;
    }
    const value = toHive
      ? computeEstimatedHiveFromHbdConvert(parsedAmount, hiveUsd)
      : computeEstimatedHbdFromHiveConvert(parsedAmount, hiveUsd, hbdUsd);
    return value === null ? ZERO_DISPLAY : value.toFixed(2);
  }, [hasAmount, parsedAmount, toHive, hiveUsd, hbdUsd]);

  const estimatedUsd = useMemo(() => {
    const fromUsd = toHive ? hbdUsd : hiveUsd;
    if (!hasAmount || parsedAmount === null || fromUsd <= 0) {
      return ZERO_DISPLAY;
    }
    return (parsedAmount * fromUsd).toFixed(2);
  }, [hasAmount, parsedAmount, toHive, hiveUsd, hbdUsd]);

  const immediateHbd = useMemo(() => {
    if (toHive || !hasAmount || parsedAmount === null) {
      return ZERO_DISPLAY;
    }
    const hbdPerHive = deriveHbdPerHiveFromRates(hiveUsd, hbdUsd);
    if (hbdPerHive === null) {
      return ZERO_DISPLAY;
    }
    return computeImmediateHbdFromHiveConvert(parsedAmount, hbdPerHive).toFixed(2);
  }, [toHive, hasAmount, parsedAmount, hiveUsd, hbdUsd]);

  const canSubmit = useMemo(() => {
    return validateHiveWalletAmount(amount, maxAmount) === null;
  }, [amount, maxAmount]);

  const onSubmit = async () => {
    hiveBroadcast.setError(null);
    const amountError = validateHiveWalletAmount(amount, maxAmount);
    if (amountError) {
      setValidationError(t(hiveWalletFormValidationMessageKey(amountError)));
      return;
    }
    const parsed = parseHiveAmount(amount);
    if (parsed === null) {
      return;
    }
    setValidationError(null);
    const opInput = {
      owner: account,
      requestid: toHiveUint32RequestId(),
      amount: parsed,
    };
    const ok = await hiveBroadcast.broadcast([
      toHive ? buildConvertOp(opInput) : buildCollateralizedConvertOp(opInput),
    ]);
    if (ok) {
      onClose();
    }
  };

  return (
    <AppModal open={open} onClose={onClose} labelledBy={titleId}>
      <div className="p-card-padding">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-section font-weight-strong text-fg">
            {t(
              toHive
                ? 'wallet_convert_hive_modal_title'
                : 'wallet_convert_hbd_modal_title',
            )}
          </h2>
          <AppModalCloseButton onClose={onClose} />
        </div>

        <p className="text-body-sm text-muted">
          {t(toHive ? 'wallet_convert_hive_notice' : 'wallet_convert_hbd_notice')}
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <WalletModalFieldLabel>{t('from')}</WalletModalFieldLabel>
            <WalletAssetAmountField
              value={amount}
              onChange={setAmount}
              asset={fromAsset}
              onAssetChange={() => undefined}
              options={fromAssetOptions}
              assetDisabled
              maxAmount={maxAmount}
            />
            <WalletModalBalanceLine
              amount={maxAmount}
              symbol={fromAsset}
              onSelect={() => setAmount(maxAmount)}
              labelKey="your_balance"
            />
          </div>

          <div>
            <WalletModalFieldLabel>{t('to')}</WalletModalFieldLabel>
            <WalletAssetAmountField
              value={estimatedReceive}
              onChange={() => undefined}
              asset={toAsset}
              onAssetChange={() => undefined}
              options={toAssetOptions}
              assetDisabled
              maxAmount="0"
              amountReadOnly
              showMaxButton={false}
            />
          </div>
        </div>

        <p className="mt-4 text-body-sm text-muted">
          {t('estimated_transaction_value')}: {estimatedUsd} USD
        </p>
        {toHive ? null : (
          <p className="mt-2 text-body-sm text-muted">
            {t('wallet_convert_hbd_immediate', {
              amount: immediateHbd,
            })}
          </p>
        )}

        {validationError ? (
          <p className="mt-3 text-body-sm text-error" role="alert">
            {validationError}
          </p>
        ) : null}
        {hiveBroadcast.error ? (
          <p className="mt-3 text-body-sm text-error" role="alert">
            {t(engineTokenBroadcastErrorMessageKey(hiveBroadcast.error))}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-btn border border-border bg-surface-control px-4 py-2 text-body font-weight-strong text-fg"
            onClick={onClose}
            disabled={hiveBroadcast.pending}
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            className="rounded-btn bg-accent px-4 py-2 text-body font-weight-strong text-accent-fg disabled:opacity-50"
            disabled={!canSubmit || hiveBroadcast.pending}
            onClick={() => void onSubmit()}
          >
            {t('submit')}
          </button>
        </div>
      </div>
    </AppModal>
  );
}
