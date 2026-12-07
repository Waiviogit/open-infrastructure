import { buildRedisKey } from '@opden-data-layer/common';
import { sharedRedisKey } from '@opden-data-layer/core';

const APP = 'ipfs-gateway';

export const redisKey = {
  /** Fixed-window upload counter of one account: `m` per minute, `d` per UTC day. */
  uploadCounter: (account: string, window: 'm' | 'd', bucket: number) =>
    buildRedisKey(APP, 'cache', 'upload-rate', account, window, bucket),
  /** API key verified through auth-api; auth-api deletes it on revocation. */
  apiKey: (keyId: string) => sharedRedisKey.ipfsGatewayApiKey(keyId),
} as const;
