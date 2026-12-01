/** Swagger tag names — one group per NestJS controller (or controller family). */
export const queryApiOpenApiTags = {
  objects: 'Objects',
  users: 'Users',
  categories: 'Categories',
  userThreads: 'User threads',
  userActivity: 'User activity',
  userWallet: 'User wallet',
  hiveWalletAdvanced: 'Wallet / Hive advanced',
  waivWalletAdvanced: 'Wallet / WAIV advanced',
  userPostDrafts: 'User post drafts',
  activityMessageNotes: 'Activity message notes',
  posts: 'Posts',
  hubFeed: 'Hub feed',
  search: 'Search',
  places: 'Places',
  discover: 'Discover',
  currency: 'Currency',
  waiv: 'WAIV',
  obl: 'OBL',
  oblOfferDrafts: 'OBL offer drafts',
  rateLimit: 'Rate limit',
} as const;

export const queryApiOpenApiTagDefinitions = [
  {
    name: queryApiOpenApiTags.objects,
    description: 'Object resolve, refs, gallery, followers, authority, updates.',
  },
  {
    name: queryApiOpenApiTags.users,
    description: 'Profiles, social lists, favorites, shop, blog and mentions feeds.',
  },
  {
    name: queryApiOpenApiTags.categories,
    description: 'Global department category object feeds.',
  },
  {
    name: queryApiOpenApiTags.userThreads,
    description: 'Profile threads and comments feeds.',
  },
  {
    name: queryApiOpenApiTags.userActivity,
    description: 'Account activity history.',
  },
  {
    name: queryApiOpenApiTags.userWallet,
    description: 'Hive, WAIV, and Engine wallet reads for a profile.',
  },
  {
    name: queryApiOpenApiTags.hiveWalletAdvanced,
    description: 'Hive L1 advanced wallet report and exemptions.',
  },
  {
    name: queryApiOpenApiTags.waivWalletAdvanced,
    description: 'WAIV advanced wallet report.',
  },
  {
    name: queryApiOpenApiTags.userPostDrafts,
    description: 'JWT-authenticated post draft CRUD.',
  },
  // Activity notes are paused (docs/apps/query-api/spec/activity-message-notes.md).
  // {
  //   name: queryApiOpenApiTags.activityMessageNotes,
  //   description: 'JWT-authenticated private notes on activity messages (owner only).',
  // },
  {
    name: queryApiOpenApiTags.posts,
    description: 'Single post, voters, and discussion reads.',
  },
  {
    name: queryApiOpenApiTags.hubFeed,
    description: 'Hub start page tabs filtered by the left rail (sort, My feed, author, object).',
  },
  {
    name: queryApiOpenApiTags.places,
    description: 'Google Maps places near the caller (IP-biased) and their links to ODL objects.',
  },
  {
    name: queryApiOpenApiTags.search,
    description: 'Predictive search and object-by-id resolution.',
  },
  {
    name: queryApiOpenApiTags.discover,
    description: 'Discover browse facets.',
  },
  {
    name: queryApiOpenApiTags.currency,
    description: 'Market, fiat, and Hive Engine rate reads.',
  },
  {
    name: queryApiOpenApiTags.waiv,
    description: 'WAIV token page: stats and pool-wide swap history.',
  },
  {
    name: queryApiOpenApiTags.obl,
    description: 'Open Business Layer reads: offer search, mutual ledger, balance, USD conversion.',
  },
  {
    name: queryApiOpenApiTags.oblOfferDrafts,
    description: 'JWT-authenticated OBL offer draft CRUD.',
  },
  {
    name: queryApiOpenApiTags.rateLimit,
    description: 'Request limits and usage of the signed-in account.',
  },
] as const;
