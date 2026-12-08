'use client';

import { useEffect, useId, useMemo, useState } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import type { MessageKey } from '@/i18n/types';
import { AppModal, AppModalCloseButton, AppLoader } from '@/shared/presentation';

import type { EngineDepositListApiResponse } from '../../../application/dto/engine-swap-api.schema';
import type { BuildDepositInstructionBroadcastInput } from '../../../domain/build-deposit-instruction-osl-payload';
import {
  fetchEngineDepositAddress,
  fetchEngineDepositList,
} from '../../../infrastructure/clients/engine-swap.client';
import type { WalletDepositModalState } from '../../../domain/wallet-modal-types';
import { isHiveL1TransferAsset } from '../../../domain/wallet-modal-types';
import { WalletModalFieldLabel } from '../shared/wallet-modal-field-label';
import { ChevronDownIcon } from '@/icons';
import { useWalletModal } from './wallet-modal-context';
import { useDepositInstructionBroadcast } from '../../hooks/use-deposit-instruction-broadcast';

/** L1 asset preselected when the deposit modal opens without a symbol. */
const DEFAULT_DEPOSIT_SYMBOL = 'HIVE';

function WalletDepositInstructionsParagraph({
  variant,
  symbol,
  swapSymbol,
  account,
}: {
  variant: 'account' | 'address';
  symbol: string;
  swapSymbol: string;
  account: string;
}) {
  const { t } = useI18n();
  const leadKey =
    variant === 'account'
      ? 'wallet_deposit_instructions_lead_account'
      : 'wallet_deposit_instructions_lead_address';
  const highlight = 'font-weight-strong text-fg';

  return (
    <p className="mt-2 text-body-sm text-muted">
      <span className={highlight}>
        {t(leadKey, { symbol })}
      </span>{' '}
      {t('wallet_deposit_instructions_confirmed_prefix')}{' '}
      <span className={highlight}>{swapSymbol}</span>{' '}
      {t('wallet_deposit_instructions_credited_to')}{' '}
      <span className={highlight}>@{account}</span>.
    </p>
  );
}

function depositQrCodeUrl(value: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(value)}`;
}

/** Pretty-print JSON memos for display; copy still uses the raw chain memo. */
function formatDepositMemoForDisplay(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw) as unknown, null, 2);
  } catch {
    return raw;
  }
}

export type WalletDepositModalProps = {
  open: boolean;
  onClose: () => void;
  account: string;
  state: WalletDepositModalState;
};

export function WalletDepositModal({
  open,
  onClose,
  account,
  state,
}: WalletDepositModalProps) {
  const initialSymbol = state.symbol?.trim().toUpperCase() || DEFAULT_DEPOSIT_SYMBOL;
  const { t } = useI18n();
  const { openModal } = useWalletModal();
  const {
    broadcast: broadcastDepositInstruction,
    pending: depositBroadcastPending,
    error: depositBroadcastError,
  } = useDepositInstructionBroadcast(account);
  const titleId = useId();
  const [depositList, setDepositList] = useState<EngineDepositListApiResponse | null>(
    null,
  );
  const [listError, setListError] = useState<MessageKey | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [symbol, setSymbol] = useState<string>(initialSymbol);
  const [accountTarget, setAccountTarget] = useState<string | null>(null);
  const [memo, setMemo] = useState<string | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [pair, setPair] = useState<string | null>(null);
  const [exRate, setExRate] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setListLoading(true);
    setListError(null);
    setDepositList(null);
    setSymbol(initialSymbol);
    void fetchEngineDepositList(account)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setDepositList(result);
        const preferred =
          result.tokens.find((token) => token.symbol === initialSymbol) ??
          result.tokens.find((token) => token.symbol === DEFAULT_DEPOSIT_SYMBOL) ??
          result.tokens[0];
        if (preferred) {
          setSymbol(preferred.symbol);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setListError('wallet_deposit_unavailable');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setListLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, account, initialSymbol]);

  const selectedToken = useMemo(
    () => depositList?.tokens.find((token) => token.symbol === symbol) ?? null,
    [depositList, symbol],
  );

  useEffect(() => {
    if (!open || !symbol || listError) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAccountTarget(null);
    setMemo(null);
    setAddress(null);
    setPair(null);
    setExRate(1);
    void fetchEngineDepositAddress(account, symbol)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setAccountTarget(result.account);
        setMemo(result.memo);
        setAddress(result.address);
        setPair(result.pair);
        setExRate(result.exRate ?? 1);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) {
          setError('wallet_deposit_unavailable');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, account, symbol, listError]);

  const copy = async (value: string | null) => {
    if (!value) {
      return;
    }
    await navigator.clipboard.writeText(value);
  };

  const swapSymbol = selectedToken?.swapSymbol ?? `SWAP.${symbol}`;
  const hasInstructions =
    !loading && !error && Boolean(address || accountTarget || memo || pair);
  const showDepositInstructions =
    !loading && hasInstructions && Boolean(accountTarget || address);
  const memoDisplay = memo ? formatDepositMemoForDisplay(memo) : '';
  const canContinue =
    hasInstructions &&
    Boolean(accountTarget && memo && isHiveL1TransferAsset(symbol));
  const canDone = hasInstructions && !canContinue;

  /** The instructions shown right now, as recorded on-chain (`hive_engine_deposit`). */
  const shownInstruction: BuildDepositInstructionBroadcastInput | null =
    hasInstructions && pair
      ? {
          destination: account,
          symbolIn: symbol,
          symbolOut: swapSymbol,
          pair,
          exRate,
          memo,
          depositAccount: accountTarget,
          address,
        }
      : null;

  /**
   * In-app L1 deposit: no signature here. The transfer modal records the
   * instructions only after the transfer itself succeeded, so an abandoned or
   * retried deposit leaves no extra instruction on-chain.
   */
  const onContinue = () => {
    if (!canContinue || !accountTarget || !memo || depositBroadcastPending) {
      return;
    }
    onClose();
    openModal({
      kind: 'transfer',
      asset: symbol,
      presetTo: accountTarget,
      presetMemo: memo,
      lockAsset: true,
      lockRecipient: true,
      depositInstruction: shownInstruction ?? undefined,
    });
  };

  /** External-chain deposit: the user sends outside the app, so record on Done. */
  const onDone = () => {
    if (!canDone || !shownInstruction || depositBroadcastPending) {
      return;
    }
    void broadcastDepositInstruction(shownInstruction).then((ok) => {
      if (ok) {
        onClose();
      }
    });
  };

  return (
    <AppModal open={open} onClose={onClose} labelledBy={titleId}>
      <div className="p-card-padding">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-section font-weight-strong text-fg">
            {t('deposit')}
          </h2>
          <AppModalCloseButton onClose={onClose} />
        </div>

        <div className="space-y-4 text-body-sm text-muted">
          <p>
            {t('wallet_deposit_processed_by')}{' '}
            <a
              href="https://hive-engine.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline"
            >
              Hive-Engine.com
            </a>
            .
          </p>
          <p>{t('wallet_deposit_swap_explainer')}</p>
          <p>{t('wallet_deposit_fee_line')}</p>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <p className="text-body-sm font-weight-strong text-fg">
              1. {t('wallet_deposit_step_asset')}
            </p>
            <div className="relative mt-2">
              <select
                className="w-full appearance-none rounded-btn border border-border bg-bg py-2 pl-3 pr-9 text-body"
                value={symbol}
                disabled={listLoading || depositBroadcastPending || !depositList?.tokens.length}
                onChange={(e) => setSymbol(e.target.value)}
              >
                {(depositList?.tokens ?? []).map((item) => (
                  <option key={item.symbol} value={item.symbol}>
                    {item.displayName} ({item.symbol})
                  </option>
                ))}
              </select>
              <ChevronDownIcon size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
            </div>
          </div>

          <div>
            <p className="text-body-sm font-weight-strong text-fg">
              2. {t('wallet_deposit_step_instructions')}
            </p>
            {listError ? (
              <p className="mt-2 text-body-sm text-error">{t(listError)}</p>
            ) : null}
            {!listError && listLoading ? (
              <AppLoader
                layout="center"
                size="sm"
                label={t('activity_loading')}
                className="mt-2 py-4"
              />
            ) : null}
            {loading ? (
              <AppLoader size="sm" label={t('activity_loading')} className="mt-2" />
            ) : null}
            {showDepositInstructions ? (
              <WalletDepositInstructionsParagraph
                variant={accountTarget ? 'account' : 'address'}
                symbol={symbol}
                swapSymbol={swapSymbol}
                account={account}
              />
            ) : null}

            {address ? (
              <div className="mt-3">
                <WalletModalFieldLabel>{t('wallet_deposit_address')}</WalletModalFieldLabel>
                <div className="mt-1 flex gap-2">
                  <input
                    readOnly
                    className="min-w-0 flex-1 rounded-btn border border-border bg-surface px-3 py-2 text-body-sm"
                    value={address}
                  />
                  <button
                    type="button"
                    className="rounded-btn border border-border px-3 py-2 text-body-sm"
                    onClick={() => void copy(address)}
                    aria-label={t('copy_button')}
                  >
                    {t('copy_button')}
                  </button>
                </div>
                <div className="mt-4 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={depositQrCodeUrl(address)}
                    alt=""
                    width={220}
                    height={220}
                    className="rounded-btn border border-border bg-surface p-2"
                  />
                </div>
              </div>
            ) : null}

            {accountTarget ? (
              <div className="mt-3">
                <WalletModalFieldLabel>{t('wallet_deposit_send_to')}</WalletModalFieldLabel>
                <div className="mt-1 flex gap-2">
                  <input
                    readOnly
                    className="min-w-0 flex-1 rounded-btn border border-border bg-surface px-3 py-2 text-body-sm"
                    value={accountTarget}
                  />
                  <button
                    type="button"
                    className="rounded-btn border border-border px-3 py-2 text-body-sm"
                    onClick={() => void copy(accountTarget)}
                  >
                    {t('copy_button')}
                  </button>
                </div>
              </div>
            ) : null}

            {memo ? (
              <div className="mt-3">
                <WalletModalFieldLabel>
                  {t('wallet_deposit_required_memo')}
                </WalletModalFieldLabel>
                <div className="mt-1 flex items-start gap-2">
                  <textarea
                    readOnly
                    rows={Math.min(10, Math.max(4, memoDisplay.split('\n').length))}
                    className="min-w-0 flex-1 resize-none whitespace-pre-wrap break-words rounded-btn border border-border bg-surface px-3 py-2 font-mono text-body-sm text-fg"
                    value={memoDisplay}
                  />
                  <button
                    type="button"
                    className="self-start rounded-btn border border-border px-3 py-2 text-body-sm"
                    onClick={() => void copy(memo)}
                  >
                    {t('copy_button')}
                  </button>
                </div>
                <p className="mt-2 text-body-sm text-error">
                  {t('wallet_deposit_memo_warning')}
                </p>
              </div>
            ) : null}

            {error ? <p className="mt-2 text-body-sm text-error">{t(error)}</p> : null}
            {depositBroadcastError ? (
              <p className="mt-2 text-body-sm text-error" role="alert">
                {t('wallet_deposit_unavailable')}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-btn border border-border bg-surface px-4 py-2 text-body font-weight-strong text-fg"
            onClick={onClose}
          >
            {t('cancel')}
          </button>
          {canContinue ? (
            <button
              type="button"
              className="rounded-btn bg-accent px-4 py-2 text-body font-weight-strong text-accent-fg disabled:opacity-50"
              disabled={depositBroadcastPending}
              onClick={onContinue}
            >
              {t('continue')}
            </button>
          ) : null}
          {canDone ? (
            <button
              type="button"
              className="rounded-btn bg-accent px-4 py-2 text-body font-weight-strong text-accent-fg disabled:opacity-50"
              disabled={depositBroadcastPending}
              onClick={onDone}
            >
              {t('done')}
            </button>
          ) : null}
        </div>
      </div>
    </AppModal>
  );
}
