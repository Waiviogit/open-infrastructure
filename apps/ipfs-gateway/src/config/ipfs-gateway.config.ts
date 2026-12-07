import { validateIpfsGatewayEnv } from './env.validation';

export default () => {
  const env = validateIpfsGatewayEnv(
    process.env as unknown as Record<string, unknown>,
  );
  const peerUrls =
    env.IPFS_PEER_URLS?.split(',')
      .map((u) => u.trim())
      .filter(Boolean) ?? [];

  return {
    jwt: {
      secret: env.JWT_SECRET,
    },
    port: env.PORT,
    redis: {
      uri: env.REDIS_URI,
    },
    ipfs: {
      apiUrl: env.IPFS_API_URL,
      gatewayUrl: env.IPFS_GATEWAY_URL,
    },
    rateLimit: {
      mode: env.UPLOAD_RATE_LIMIT_MODE,
      internalApiKey: env.INTERNAL_API_KEY,
      uploads: {
        perMinute: env.UPLOAD_RATE_LIMIT_PER_MINUTE,
        perDay: env.UPLOAD_RATE_LIMIT_PER_DAY,
      },
    },
    authApi: {
      url: env.AUTH_API_BASE_URL.replace(/\/+$/, ''),
    },
    peers: {
      urls: peerUrls,
      syncIntervalMs: env.PIN_SYNC_INTERVAL_MS,
    },
  };
};
