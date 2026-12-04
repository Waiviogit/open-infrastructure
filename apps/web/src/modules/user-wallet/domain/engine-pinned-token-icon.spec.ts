import { getEnginePinnedTokenIconSrc } from './engine-pinned-token-icon';

describe('getEnginePinnedTokenIconSrc', () => {
  it('returns bundled logos for the four pinned SWAP tokens', () => {
    expect(getEnginePinnedTokenIconSrc('SWAP.HIVE')).toBe(
      '/images/icons/cryptocurrencies/swap/swap-hive.png',
    );
    expect(getEnginePinnedTokenIconSrc('SWAP.HBD')).toBe(
      '/images/icons/cryptocurrencies/swap/swap-hbd.png',
    );
    expect(getEnginePinnedTokenIconSrc('SWAP.BTC')).toBe(
      '/images/icons/cryptocurrencies/swap/swap-btc.png',
    );
    expect(getEnginePinnedTokenIconSrc('SWAP.LTC')).toBe(
      '/images/icons/cryptocurrencies/swap/swap-ltc.png',
    );
  });

  it('matches symbols case-insensitively', () => {
    expect(getEnginePinnedTokenIconSrc(' swap.hbd ')).toBe(
      '/images/icons/cryptocurrencies/swap/swap-hbd.png',
    );
  });

  it('returns null for disabled pegged symbols', () => {
    expect(getEnginePinnedTokenIconSrc('SWAP.ETH')).toBeNull();
  });

  it('returns null for non-pinned symbols', () => {
    expect(getEnginePinnedTokenIconSrc('DEC')).toBeNull();
    expect(getEnginePinnedTokenIconSrc('WAIV')).toBeNull();
  });
});
