import { buildRedisKey, sharedRedisKey } from '@opden-data-layer/core';

const APP = 'query-api';

export const redisKey = {
  discoverTagCategories: (objectType: string) =>
    buildRedisKey(APP, 'cache', 'tag-categories', objectType),
  /** `lineageHash` is a sha256 of the category lineage (names never become key segments). */
  /** `v2`: the level carries `other_count` (older cached levels lack it). */
  discoverCategories: (objectType: string, lineageHash: string) =>
    buildRedisKey(APP, 'cache', 'discover-categories', 'v2', objectType, lineageHash),
  /** `governanceSegment` from `governanceOverlayCacheSegment` (counts follow the resolved governance). */
  listItemCount: (
    governanceSegment: string,
    parentObjectId: string,
    listRefId: string,
  ) =>
    buildRedisKey(
      APP,
      'cache',
      'list-count',
      governanceSegment,
      parentObjectId,
      listRefId,
    ),
  objectRefExpansion: (
    governanceSegment: string,
    parentObjectId: string,
    locale: string,
    viewerSegment: string,
    refIdsSegment: string,
  ) =>
    buildRedisKey(
      APP,
      'cache',
      'obj-refs',
      governanceSegment,
      parentObjectId,
      locale,
      viewerSegment,
      refIdsSegment,
    ),
  postRewardWaivHiveRate: () =>
    buildRedisKey(APP, 'cache', 'post-reward', 'waiv-hive-usd'),
  postRewardFiatRates: (base: string) =>
    buildRedisKey(APP, 'cache', 'post-reward', 'fiat', base),
  hiveGlobalProperties: () =>
    buildRedisKey(APP, 'cache', 'hive', 'dynamic-global-properties'),
  hubFeedFilterCounts: (account: string, tab: string) =>
    buildRedisKey(APP, 'cache', 'hub-feed-filters', 'v2', account.trim().toLowerCase(), tab),
  hiveRewardFund: () => buildRedisKey(APP, 'cache', 'reward-fund', 'hive'),
  changellyDepositCurrencies: () =>
    buildRedisKey(APP, 'cache', 'changelly', 'deposit-currencies', 'v1'),
  /** Shared with chain-indexer, which deletes it on the account's profile update. */
  hiveAccount: (accountName: string) => sharedRedisKey.queryApiHiveAccount(accountName),
  waivRewardPool: () => buildRedisKey(APP, 'cache', 'waiv', 'reward-pool'),
  waivDieselPool: () => buildRedisKey(APP, 'cache', 'waiv', 'diesel-pool'),
  waivStats: () => buildRedisKey(APP, 'cache', 'waiv', 'stats', 'v1'),
  waivAccountCounts: () => buildRedisKey(APP, 'cache', 'waiv', 'account-counts', 'v1'),
  waivGeneratedReportLock: (reportId: string) =>
    buildRedisKey(APP, 'lock', 'waiv-generated-report', reportId),
  /** `v3`: the last segment is `governanceOverlayCacheSegment` (overlay object id + admin). */
  affiliateGovernanceCodes: (
    governanceObjectId: string,
    governanceSegment: string,
  ) =>
    buildRedisKey(
      APP,
      'cache',
      'affiliate-codes',
      'governance',
      'v3',
      governanceObjectId || 'none',
      governanceSegment,
    ),
  /** `fingerprint` hashes the generation inputs, so recipe or featured-post edits get a new link. */
  instacartRecipeLink: (objectId: string, fingerprint: string) =>
    buildRedisKey(APP, 'cache', 'instacart-recipe', objectId, fingerprint),
  /** `queryHash` is a sha256 of the normalized query (raw text never becomes a key segment). */
  placesSearch: (queryHash: string, languageCode: string, biasSegment: string) =>
    buildRedisKey(APP, 'cache', 'places', 'search', languageCode, biasSegment, queryHash),
  placeDetails: (placeId: string, languageCode: string) =>
    buildRedisKey(APP, 'cache', 'places', 'details', languageCode, placeId),
  /**
   * Fixed-window request counter (docs/spec/rate-limiting.md). `subjectKind` is `acct` or `ip`;
   * `subjectId` is the account name or a sha256 of the IP / IPv6 /64 prefix.
   */
  rateLimitCounter: (
    subjectKind: string,
    subjectId: string,
    window: 'm' | 'd',
    bucket: number,
  ) => buildRedisKey(APP, 'cache', 'rate', subjectKind, subjectId, window, bucket),
  /** API key lookup; auth-api deletes it on revocation. */
  apiKey: (keyId: string) => sharedRedisKey.queryApiApiKey(keyId),
  /** Fixed-window counter per client per minute; `clientHash` is a sha256 of the IP (IPv6 has colons). */
  placesRateLimit: (clientHash: string, minuteBucket: number) =>
    buildRedisKey(APP, 'cache', 'places', 'rate', clientHash, minuteBucket),
  affiliatePersonalCodes: (
    account: string,
    governanceObjectId: string,
    governanceSegment: string,
  ) =>
    buildRedisKey(
      APP,
      'cache',
      'affiliate-codes',
      'personal',
      'v3',
      account.trim().toLowerCase(),
      governanceObjectId || 'none',
      governanceSegment,
    ),
} as const;
