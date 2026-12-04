const SWAP_ICON_DIR = '/images/icons/cryptocurrencies/swap';

/**
 * Bundled logos for the pinned SWAP.* rows on the ENGINE wallet tab.
 * They win over the token's on-chain `metadata.icon` (SWAP.HBD's points at a dead host).
 */
const PINNED_SWAP_ICON_SRC: Readonly<Record<string, string>> = {
  'SWAP.HIVE': `${SWAP_ICON_DIR}/swap-hive.png`,
  'SWAP.HBD': `${SWAP_ICON_DIR}/swap-hbd.png`,
  'SWAP.BTC': `${SWAP_ICON_DIR}/swap-btc.png`,
  'SWAP.LTC': `${SWAP_ICON_DIR}/swap-ltc.png`,
};

export function getEnginePinnedTokenIconSrc(symbol: string): string | null {
  return PINNED_SWAP_ICON_SRC[symbol.trim().toUpperCase()] ?? null;
}
