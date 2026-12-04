'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

import { getEnginePinnedTokenIconSrc } from '../../../domain/engine-pinned-token-icon';

type EngineWalletTokenIconProps = {
  symbol: string;
  iconUrl: string | null;
};

export function EngineWalletTokenIcon({
  symbol,
  iconUrl,
}: EngineWalletTokenIconProps) {
  const localSrc = getEnginePinnedTokenIconSrc(symbol);
  const [remoteFailed, setRemoteFailed] = useState(false);

  useEffect(() => {
    setRemoteFailed(false);
  }, [iconUrl, symbol]);

  const remoteSrc =
    !localSrc && iconUrl && !remoteFailed ? iconUrl : null;
  const src = localSrc ?? remoteSrc;

  if (!src) {
    return (
      <div
        aria-hidden
        className="flex h-full w-full items-center justify-center text-caption text-muted"
      >
        {symbol.slice(0, 1)}
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt=""
      fill
      className="object-cover"
      sizes="40px"
      unoptimized={Boolean(remoteSrc)}
      onError={() => {
        if (remoteSrc) {
          setRemoteFailed(true);
        }
      }}
    />
  );
}
