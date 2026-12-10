/** In-memory cache TTL for Hive chain global properties used in HP conversion. */
export const HIVE_CHAIN_CONTEXT_CACHE_TTL_MS = 60_000;

/**
 * Hive RPC nodes used when `HIVE_RPC_NODES` is unset. dhive fails over to the
 * next URL in order when the current one keeps erroring.
 * Same list as `HIVE_RPC_NODES` in `libs/clients/src/hive-client/constants.ts`;
 * agent-wallet does not import `@opden-data-layer/clients` (Redis/pg/Nest deps).
 */
export const DEFAULT_HIVE_RPC_NODES: readonly string[] = [
  'https://api.deathwing.me',
  'https://api.hive.blog',
  'https://api.openhive.network',
  'https://rpc.mahdiyari.info',
];
