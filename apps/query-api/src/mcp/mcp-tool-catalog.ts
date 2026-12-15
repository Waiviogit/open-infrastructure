/** Single source of truth for query-api MCP tool metadata (catalog resource + tests). */
export interface QueryMcpToolCatalogEntry {
  name: string;
  description: string;
  httpEquivalent?: string;
  specPath?: string;
}

export const QUERY_MCP_ROUTING_SKILL_PATH =
  'vendor/skills/odl/query-api-mcp-routing/SKILL.md';

export const QUERY_MCP_TOOL_CATALOG: readonly QueryMcpToolCatalogEntry[] = [
  {
    name: 'search',
    description:
      'Predictive search for objects and users (live data). Use for header-style lookup; see search.md for counts vs results.',
    httpEquivalent: 'GET /query/v1/search',
    specPath: 'docs/apps/query-api/spec/search.md',
  },
  {
    name: 'search_places',
    description:
      'Google Maps places for a text query, biased to the caller IP location. Each place has existing_object_id when an ODL object already links it (identifier type googleMaps). Rate limited; enabled=false when Google is not configured.',
    httpEquivalent: 'GET /query/v1/places/search',
    specPath: 'docs/apps/query-api/spec/places.md',
  },
  {
    name: 'get_place_details',
    description:
      'Full Google Maps place data (address parts, phone, website, opening hours, photo URL) plus existing_object_id. Use before creating an object from a place.',
    httpEquivalent: 'GET /query/v1/places/{place_id}',
    specPath: 'docs/apps/query-api/spec/places.md',
  },
  {
    name: 'get_place_object',
    description:
      'ODL object already linked to a Google Maps place id (identifier type googleMaps), or not found. Use to avoid creating duplicates.',
    httpEquivalent: 'GET /query/v1/places/{place_id}/object',
    specPath: 'docs/apps/query-api/spec/places.md',
  },
  {
    name: 'search_counts',
    description:
      'Tab counts for search: objects by type (counted in product groups) + users. Object counts stop at a cap: when counts_capped is true every type count is a lower bound (show N+). Pair with search when UI needs tab badges.',
    httpEquivalent: 'GET /query/v1/search/counts',
    specPath: 'docs/apps/query-api/spec/search.md',
  },
  {
    name: 'discover_objects',
    description:
      'Browse objects by type, tags (AND), sort, optional text query, optional map bounding box (swLng,swLat,neLng,neLat), category_path and creator (Hive account that created the object, e.g. signed offers of one author); other=true lists the Other category of category_path (objects in none of its shown child categories). Use for catalog/discover pages, not quick search.',
    httpEquivalent: 'GET /query/v1/discover/objects',
    specPath: 'docs/apps/query-api/spec/discover.md',
  },
  {
    name: 'discover_users',
    description: 'Browse users with optional text query and cursor pagination.',
    httpEquivalent: 'GET /query/v1/discover/users',
  },
  {
    name: 'discover_tag_categories',
    description: 'Tag category facets for an object type (discover filters), optionally within category_path or its Other category (other=true).',
    httpEquivalent: 'GET /query/v1/discover/tag-categories',
  },
  {
    name: 'discover_categories',
    description:
      'One level of the category tree of an object type (children of category_path), counted in product groups and narrowed by q / tags / box; categories with fewer than 3 groups or over 60% of the level are hidden. Below the root, other_count = groups in none of the listed children (the Other category).',
    httpEquivalent: 'GET /query/v1/discover/categories',
  },
  {
    name: 'discover_sections',
    description:
      'Category blocks of a category (children of category_path): per child category its top objects by rank and its group count; paged by category name. The last page adds the Other block (groups in none of the children).',
    httpEquivalent: 'GET /query/v1/discover/sections',
  },
  {
    name: 'resolve_object',
    description:
      'Resolve one object with governance masking and optional update_types filter (empty = all present updates). For signed_offer / signed_request wrappers also returns linked_offers (latest version of each linked OBL offer, viewer_signed) and viewer_can_rate.',
    httpEquivalent: 'POST /query/v1/objects/resolve',
    specPath: 'docs/apps/query-api/spec/objects-resolve.md',
  },
  {
    name: 'resolve_nested_objects',
    description:
      'Batch lightweight object projections by id list; optional update_types (omit or empty = nested defaults: listItem, sortCustom, pageContent, legalText, skillContent, name).',
    httpEquivalent: 'POST /query/v1/objects/resolve-nested',
    specPath: 'docs/apps/query-api/spec/objects-resolve-nested.md',
  },
  {
    name: 'get_object_head',
    description:
      'Cheap hero subset of one object (name, title, image with parent fallback, imageBackground, identifier, status, weight); viewer-independent. Use resolve_object for every field and counts.',
    httpEquivalent: 'GET /query/v1/objects/:id/head',
    specPath: 'docs/apps/query-api/spec/object-head.md',
  },
  {
    name: 'check_object_exists',
    description: 'Boolean existence check for an object id.',
    httpEquivalent: 'GET /query/v1/objects/:id/exists',
  },
  {
    name: 'get_object_instacart_link',
    description:
      'Instacart recipe shopping URL for a recipe that has an instacart identifier. Optional country override.',
    httpEquivalent: 'GET /query/v1/objects/:id/instacart-link',
    specPath: 'docs/apps/query-api/spec/instacart-recipe-link.md',
  },
  {
    name: 'get_object_options',
    description:
      'Aggregated product variant options grouped by category (Color, Size, etc.) across meta_group_id siblings.',
    httpEquivalent: 'GET /query/v1/objects/:id/options',
    specPath: 'docs/apps/query-api/spec/object-options.md',
  },
  {
    name: 'get_object_related',
    description: 'Paginated related objects (IS_RELATED_TO).',
    httpEquivalent: 'GET /query/v1/objects/:id/related',
    specPath: 'docs/apps/query-api/spec/object-ref-list-endpoints.md',
  },
  {
    name: 'get_object_related_album_preview',
    description: 'Preview images for virtual Related gallery (post-derived).',
    httpEquivalent: 'GET /query/v1/objects/:id/gallery/related/preview',
    specPath: 'docs/apps/query-api/spec/object-related-album.md',
  },
  {
    name: 'get_object_related_album',
    description: 'Paginated virtual Related gallery images.',
    httpEquivalent: 'GET /query/v1/objects/:id/gallery/related',
    specPath: 'docs/apps/query-api/spec/object-related-album.md',
  },
  {
    name: 'get_object_similar',
    description: 'Paginated similar objects (IS_SIMILAR_TO).',
    httpEquivalent: 'GET /query/v1/objects/:id/similar',
    specPath: 'docs/apps/query-api/spec/object-ref-list-endpoints.md',
  },
  {
    name: 'get_object_add_on',
    description: 'Paginated add-on objects (ADD_ON).',
    httpEquivalent: 'GET /query/v1/objects/:id/add-on',
    specPath: 'docs/apps/query-api/spec/object-ref-list-endpoints.md',
  },
  {
    name: 'get_object_field_references',
    description:
      'Preview groups of objects referencing a person/business via schema fields (author, merchant, etc.).',
    httpEquivalent: 'GET /query/v1/objects/:id/field-references',
    specPath: 'docs/apps/query-api/spec/object-field-references.md',
  },
  {
    name: 'get_object_field_references_by_type',
    description: 'Paginated field-reference list for one target object type.',
    httpEquivalent: 'GET /query/v1/objects/:id/field-references/:referenceObjectType',
    specPath: 'docs/apps/query-api/spec/object-field-references.md',
  },
  {
    name: 'get_object_followers',
    description: 'Users following an object.',
    httpEquivalent: 'GET /query/v1/objects/:id/followers',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_object_experts',
    description: 'Users with per-object expertise on an object.',
    httpEquivalent: 'GET /query/v1/objects/:id/experts',
    specPath: 'docs/apps/query-api/spec/object-experts.md',
  },
  {
    name: 'get_object_favorited_by',
    description: 'Accounts that favorited an object.',
    httpEquivalent: 'GET /query/v1/objects/:id/favorited-by',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_object_ownership',
    description: 'Ownership holders for an object (exclusive or supervised).',
    httpEquivalent: 'GET /query/v1/objects/:id/ownership',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_object_updates',
    description: 'Paginated update feed for an object (history tab).',
    httpEquivalent: 'GET /query/v1/objects/:id/updates',
  },
  {
    name: 'get_object_posts',
    description:
      'Paginated posts feed for an object (Reviews tab; legacy getPostsByObject scope). First page starts with up to 3 pinned posts plus the viewer\'s own pins; posts with a valid remove update are hidden.',
    httpEquivalent: 'POST /query/v1/objects/:id/posts',
    specPath: 'docs/apps/query-api/spec/object-posts-feed.md',
  },
  {
    name: 'get_object_featured_post',
    description:
      "An object's featured post in full: its top pinned post, else its newest post (source: pinned | latest), or null without posts. Same for every viewer; recipe pages show it on Details.",
    httpEquivalent: 'GET /query/v1/objects/:id/featured-post',
    specPath: 'docs/apps/query-api/spec/object-featured-post.md',
  },
  {
    name: 'get_object_threads',
    description:
      'Paginated threads feed for an object (Reviews > Threads tab; legacy byHashtag scope). Optional authors_only / authors_governance_object_id restrict threads to governance authors.',
    httpEquivalent: 'POST /query/v1/objects/:id/threads',
    specPath: 'docs/apps/query-api/spec/object-threads-feed.md',
  },
  {
    name: 'get_update_voters',
    description: 'Approve/reject voter lists for a single object update.',
    httpEquivalent: 'GET /query/v1/objects/:id/updates/:updateId/voters',
    specPath: 'docs/apps/query-api/spec/update-voters-endpoint.md',
  },
  {
    name: 'get_user_profile',
    description: 'User profile shell data by Hive account name.',
    httpEquivalent: 'GET /query/v1/users/:name/profile',
    specPath: 'docs/apps/query-api/spec/users-profile-endpoint.md',
  },
  {
    name: 'get_user_head',
    description:
      'Cheap viewer-independent profile head (display name, avatar, cover, bio, counters) from the indexed account row, without live Hive metadata. Use get_user_profile for follow state.',
    httpEquivalent: 'GET /query/v1/users/:name/head',
    specPath: 'docs/apps/query-api/spec/user-head.md',
  },
  {
    name: 'get_user_notification_settings',
    description:
      'Notification preference toggles for the authenticated viewer (X-Viewer must match account).',
    httpEquivalent: 'GET /query/v1/users/:name/notification-settings',
    specPath: 'docs/apps/query-api/spec/user-notification-settings.md',
  },
  {
    name: 'get_user_account_sidebar',
    description:
      'Profile left-rail account panel: metadata, mana, RC, and vote value estimates.',
    httpEquivalent: 'GET /query/v1/users/:name/account-sidebar',
    specPath: 'docs/apps/query-api/spec/users-account-sidebar.md',
  },
  {
    name: 'get_user_blog',
    description: 'User blog feed posts with reward projection.',
    httpEquivalent: 'POST /query/v1/users/:name/blog',
    specPath: 'docs/apps/query-api/spec/user-blog-feed-endpoint.md',
  },
  {
    name: 'get_user_blog_object_filters',
    description:
      'Faceted object filters for a user blog feed (post counts per linked object).',
    httpEquivalent: 'GET /query/v1/users/:name/blog/object-filters',
    specPath: 'docs/apps/query-api/spec/user-blog-object-filters-endpoint.md',
  },
  {
    name: 'get_user_mentions',
    description: 'Posts mentioning the user.',
    httpEquivalent: 'POST /query/v1/users/:name/mentions',
    specPath: 'docs/apps/query-api/spec/user-mentions-feed-endpoint.md',
  },
  {
    name: 'get_user_threads',
    description: 'User threads feed (root posts in thread context).',
    httpEquivalent: 'POST /query/v1/users/:name/threads',
    specPath: 'docs/apps/query-api/spec/user-threads-feed-endpoint.md',
  },
  {
    name: 'get_user_comments',
    description:
      'Paginated comments authored by the user (feed tab). See user-comments-feed-endpoint.md.',
    httpEquivalent: 'POST /query/v1/users/:name/comments',
    specPath: 'docs/apps/query-api/spec/user-comments-feed-endpoint.md',
  },
  {
    name: 'get_user_activity',
    description:
      'Paginated Hive account history for the profile activity tab (raw operations).',
    httpEquivalent: 'POST /query/v1/users/:name/activity',
    specPath: 'docs/apps/query-api/spec/user-activity-endpoint.md',
  },
  {
    name: 'get_user_waiv_wallet',
    description: 'Live WAIV wallet summary (balances, display fields, USD estimate).',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/waiv',
    specPath: 'docs/apps/query-api/spec/user-waiv-wallet-endpoint.md',
  },
  {
    name: 'get_user_waiv_wallet_history',
    description:
      'Paginated WAIV wallet transaction history (Hive Engine RPC + indexed swaps and airdrops).',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/waiv/history',
    specPath: 'docs/apps/query-api/spec/user-waiv-wallet-endpoint.md',
  },
  {
    name: 'get_user_engine_wallet',
    description:
      'Live Hive Engine wallet summary with pinned SWAP.* tokens and USD estimates.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/engine',
    specPath: 'docs/apps/query-api/spec/user-engine-wallet-endpoint.md',
  },
  {
    name: 'get_user_engine_wallet_history',
    description:
      'Paginated Hive Engine wallet history (RPC excluding WAIV + indexed swaps).',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/engine/history',
    specPath: 'docs/apps/query-api/spec/user-engine-wallet-endpoint.md',
  },
  {
    name: 'get_user_engine_swap_list',
    description: 'Swappable Hive Engine tokens and pool pairs for wallet swap UI.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/engine/swap/list',
    specPath: 'docs/apps/query-api/spec/user-engine-swap-endpoints.md',
  },
  {
    name: 'post_user_engine_swap_quote',
    description: 'AMM swap quote for Hive Engine market pools (no withdraw validation).',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/engine/swap/quote',
    specPath: 'docs/apps/query-api/spec/user-engine-swap-endpoints.md',
  },
  {
    name: 'get_user_engine_deposit_list',
    description: 'Depositable L1 tokens (BTC, LTC, HBD, HIVE, …) and their SWAP.* counterparts.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/engine/deposit/list',
    specPath: 'docs/apps/query-api/spec/user-engine-swap-endpoints.md',
  },
  {
    name: 'get_user_engine_deposit_address',
    description:
      'Hive Engine converter routing only (address/account/memo/pair/exRate/swapSymbol/destination). Does NOT write wallet history. Next: agent-wallet osl_build_hive_engine_deposit with this result as routing, then wallet_broadcast keyType posting, then show the address. Skill: hive-engine-deposit-for-agents.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/engine/deposit/address',
    specPath: 'docs/apps/query-api/spec/user-engine-swap-endpoints.md',
  },
  {
    name: 'post_user_engine_withdraw_quote',
    description: 'Multi-hop swap + withdraw custom_json quote with final-leg validation.',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/engine/withdraw/quote',
    specPath: 'docs/apps/query-api/spec/user-engine-swap-endpoints.md',
  },
  {
    name: 'get_user_engine_token_delegations',
    description: 'Incoming and outgoing Hive Engine token delegations for a user.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/engine/:symbol/delegations',
    specPath: 'docs/apps/query-api/spec/user-waiv-wallet-endpoint.md',
  },
  {
    name: 'get_user_hive_wallet',
    description:
      'Live Hive L1 wallet summary: liquid HIVE, Hive Power, RC, savings, HBD, delegation nets, USD estimate.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive',
    specPath: 'docs/apps/query-api/spec/user-hive-wallet-endpoint.md',
  },
  {
    name: 'get_user_hive_hp_delegations',
    description: 'Incoming, outgoing, and expiring HIVE Power delegations for a user.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive/delegations',
    specPath: 'docs/apps/query-api/spec/user-hive-wallet-endpoint.md',
  },
  {
    name: 'get_user_hive_rc_delegations',
    description: 'Incoming and outgoing Resource Credit delegations for a user.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive/rc-delegations',
    specPath: 'docs/apps/query-api/spec/user-hive-wallet-endpoint.md',
  },
  {
    name: 'get_user_hive_withdraw_range',
    description: 'Changelly min/max/rate for liquid HIVE withdraw to BTC, LTC, or ETH.',
    httpEquivalent:
      'GET /query/v1/users/:name/wallet/hive/withdraw/range?outputCoinType=btc|ltc|eth',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-withdraw.md',
  },
  {
    name: 'post_user_hive_withdraw_estimate',
    description: 'Changelly output estimate for a liquid HIVE withdraw amount.',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/hive/withdraw/estimate',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-withdraw.md',
  },
  {
    name: 'get_hive_deposit_currencies',
    description:
      'Coins Changelly converts into HIVE (any account), with network, protocol, extra-id name and pay-in warning. Pass search (e.g. usdt, tron) to narrow; the ticker fixes the network. Skill: changelly-hive-deposit-for-agents.',
    httpEquivalent: 'GET /query/v1/wallet/hive/deposit/currencies',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'get_user_hive_deposit_range',
    description:
      'Changelly min/max pay-in amount for a coin → HIVE deposit into the account (float or fixed rate).',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive/deposit/range',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'post_user_hive_deposit_estimate',
    description:
      'Changelly estimate for a coin → HIVE deposit: HIVE before and after the payout network fee (amountToNet is what the account receives).',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/hive/deposit/estimate',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'post_user_hive_deposit_create',
    description:
      'Creates a real Changelly exchange that pays HIVE to the account (the caller or any other Hive account) and returns the pay-in address. Nothing is signed. Show payinAddress, payinExtraId when not null, the network and exchangeId exactly as returned; never invent an address. One call per payment. Skill: changelly-hive-deposit-for-agents.',
    httpEquivalent: 'POST /query/v1/users/:name/wallet/hive/deposit/create',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'get_user_hive_deposit_status',
    description:
      'Live Changelly status of a deposit into the account (waiting, confirming, exchanging, sending, finished, failed, refunded, hold, overdue, expired).',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive/deposit/status/:exchangeId',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'get_user_hive_deposit_history',
    description:
      'Changelly deposits that pay HIVE to the account, newest Changelly order. Use it to recover a lost exchangeId.',
    httpEquivalent: 'GET /query/v1/users/:name/wallet/hive/deposit/history',
    specPath: 'docs/apps/query-api/spec/user-hive-changelly-deposit.md',
  },
  {
    name: 'post_hive_advanced_report',
    description:
      'Multi-account Hive L1 advanced wallet report with date range, mutual-transaction filter, and historical fiat.',
    httpEquivalent: 'POST /query/v1/wallet/hive/advanced-report',
    specPath: 'docs/apps/query-api/spec/user-hive-advanced-report-endpoint.md',
  },
  {
    name: 'post_hive_wallet_exemption',
    description: 'Toggle a viewer exemption for an advanced report row (excluded from totals).',
    httpEquivalent: 'POST /query/v1/wallet/hive/exemptions',
    specPath: 'docs/apps/query-api/spec/user-hive-advanced-report-endpoint.md',
  },
  {
    name: 'get_user_followers',
    description: 'Accounts following the user.',
    httpEquivalent: 'GET /query/v1/users/:name/followers',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_user_hidden_posts',
    description:
      'Posts, comments and threads the account has hidden (post_hide), most recently hidden first.',
    httpEquivalent: 'GET /query/v1/users/:name/hidden-posts',
    specPath: 'docs/apps/query-api/spec/user-moderation-lists.md',
  },
  {
    name: 'get_user_muted_accounts',
    description: 'Accounts the user has muted (Hive follow / ignore), by name.',
    httpEquivalent: 'GET /query/v1/users/:name/muted',
    specPath: 'docs/apps/query-api/spec/user-moderation-lists.md',
  },
  {
    name: 'get_user_following',
    description: 'Accounts the user follows.',
    httpEquivalent: 'GET /query/v1/users/:name/following',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_user_following_objects',
    description: 'Objects the user follows.',
    httpEquivalent: 'GET /query/v1/users/:name/following-objects',
    specPath: 'docs/apps/query-api/spec/user-social-lists.md',
  },
  {
    name: 'get_user_authority_grantors',
    description:
      'Accounts that delegated Hive owner/active/posting authority to the user. Use for "who can I post as" checks (grantors of the wallet identity). HTTP 404 means the account is absent from accounts_current, not "no grantors".',
    httpEquivalent: 'GET /query/v1/users/:name/authority-grantors',
    specPath: 'docs/apps/query-api/spec/user-account-auths-endpoint.md',
  },
  {
    name: 'get_user_authority_grantees',
    description:
      'Accounts that received Hive owner/active/posting authority from the user (outgoing delegations).',
    httpEquivalent: 'GET /query/v1/users/:name/authority-grantees',
    specPath: 'docs/apps/query-api/spec/user-account-auths-endpoint.md',
  },
  {
    name: 'get_user_favorites_types',
    description:
      'Object types in the user Favorites scope (favorites ∪ authored post links − deselect; no ownership) with counts, supports_categories and has_categories (category navigation only when true).',
    httpEquivalent: 'GET /query/v1/users/:name/favorites/types',
    specPath: 'docs/apps/query-api/spec/users-favorites-endpoint.md',
  },
  {
    name: 'get_user_favorites',
    description:
      'Paginated objects from the user Favorites scope, optionally one objectType (weight DESC).',
    httpEquivalent: 'GET /query/v1/users/:name/favorites',
    specPath: 'docs/apps/query-api/spec/users-favorites-endpoint.md',
  },
  {
    name: 'post_user_favorites_map',
    description: 'Geo-filtered objects from the user Favorites scope in a bounding box (profile map).',
    httpEquivalent: 'POST /query/v1/users/:name/favorites/map',
    specPath: 'docs/apps/query-api/spec/users-favorites-endpoint.md',
  },
  {
    name: 'get_user_expertise_counters',
    description: 'Hashtag and object expertise counts for a profile.',
    httpEquivalent: 'GET /query/v1/users/:name/expertise/counters',
    specPath: 'docs/apps/query-api/spec/user-expertise.md',
  },
  {
    name: 'get_user_expertise_objects',
    description: 'Paginated expertise objects for a profile (hashtags or objects scope).',
    httpEquivalent: 'GET /query/v1/users/:name/expertise/objects',
    specPath: 'docs/apps/query-api/spec/user-expertise.md',
  },
  {
    name: 'get_user_categories',
    description:
      'Category navigation for exactly one category type (types=[recipe|book|…]) of a user Favorites scope; live counts over the full lineage; other_count = objects in none of the listed children (the Other category; at the root also uncategorized ones).',
    httpEquivalent: 'GET /query/v1/users/:name/categories',
    specPath: 'docs/apps/query-api/spec/categories.md',
  },
  {
    name: 'get_category_objects',
    description:
      'Global paginated object feed for a department category name (weight sort, RefSummary cards).',
    httpEquivalent: 'GET /query/v1/categories/objects',
    specPath: 'docs/apps/query-api/spec/category-objects.md',
  },
  {
    name: 'get_user_shop_filters',
    description:
      'Tag category and rating filter facets for Favorites types of a user (types required, USER_FAVORITES_OBJECT_TYPES).',
    httpEquivalent: 'GET /query/v1/users/:name/shop/filters',
    specPath: 'docs/apps/query-api/spec/shop-feed-endpoints.md',
  },
  {
    name: 'get_user_shop_objects',
    description:
      'Flat Favorites object list (types required) with categoryPath/uncategorized/other/tags/rating filters (other=true: objects of categoryPath in none of its shown child categories); weight DESC keyset cursor.',
    httpEquivalent: 'GET /query/v1/users/:name/shop-objects',
    specPath: 'docs/apps/query-api/spec/shop-feed-endpoints.md',
  },
  {
    name: 'get_user_shop_sections',
    description:
      'Category sections (non-empty child categories with live counts and weight-ordered previews) for one category type; the last page adds the Other section (objects in none of the children).',
    httpEquivalent: 'GET /query/v1/users/:name/shop-sections',
    specPath: 'docs/apps/query-api/spec/shop-feed-endpoints.md',
  },
  {
    name: 'get_home_feed',
    description:
      'Hub home post feed: global for guests; personalized for viewer (followed authors, followed objects, authority objects).',
    httpEquivalent: 'POST /query/v1/posts/feed',
    specPath: 'docs/apps/query-api/spec/home-feed.md',
  },
  {
    name: 'get_hub_feed_posts',
    description:
      'Hub Posts tab for one rail filter: trending / hot (3-day window), new, my (needs viewer), author, object.',
    httpEquivalent: 'POST /query/v1/feed/posts',
    specPath: 'docs/apps/query-api/spec/hub-feed.md',
  },
  {
    name: 'get_hub_feed_threads',
    description:
      'Hub Threads tab for one rail filter: trending / hot (3-day window), new, my (needs viewer), author, object.',
    httpEquivalent: 'POST /query/v1/feed/threads',
    specPath: 'docs/apps/query-api/spec/hub-feed.md',
  },
  {
    name: 'get_hub_feed_activity',
    description:
      'Hub Activity tab (object-channel messages) for one rail filter: new, my (needs viewer), author, object.',
    httpEquivalent: 'POST /query/v1/feed/activity',
    specPath: 'docs/apps/query-api/spec/hub-feed.md',
  },
  {
    name: 'get_hub_feed_updates',
    description:
      'Hub Updates tab (object updates) for one rail filter: trending by rank (3-day window), new, my (needs viewer), author, object.',
    httpEquivalent: 'POST /query/v1/feed/updates',
    specPath: 'docs/apps/query-api/spec/hub-feed.md',
  },
  {
    name: 'get_hub_feed_presence',
    description:
      'Hub tabs (posts, threads, activity, updates) on which an account (author) or an object has any item.',
    httpEquivalent: 'GET /query/v1/feed/presence',
    specPath: 'docs/apps/query-api/spec/hub-feed.md',
  },
  {
    name: 'get_user_feed_filters',
    description:
      'Hub rail for an account and tab: followed accounts and followed objects grouped by type, each with new items in the last 72 hours.',
    httpEquivalent: 'GET /query/v1/users/:name/feed-filters',
    specPath: 'docs/apps/query-api/spec/hub-feed-filters.md',
  },
  {
    name: 'get_user_feed_filter_users',
    description:
      'Next page ("show more") of followed accounts in the hub rail, same order and counts as get_user_feed_filters.',
    httpEquivalent: 'GET /query/v1/users/:name/feed-filters/users',
    specPath: 'docs/apps/query-api/spec/hub-feed-filters.md',
  },
  {
    name: 'get_user_feed_filter_objects',
    description:
      'Next page ("show more") of followed objects of one object type in the hub rail, same order and counts as get_user_feed_filters.',
    httpEquivalent: 'GET /query/v1/users/:name/feed-filters/objects',
    specPath: 'docs/apps/query-api/spec/hub-feed-filters.md',
  },
  {
    name: 'get_post',
    description:
      'Single post by author/permlink with rewards (currency affects reward label). See single-post-endpoint.md.',
    httpEquivalent: 'GET /query/v1/posts/:author/:permlink',
    specPath: 'docs/apps/query-api/spec/single-post-endpoint.md',
  },
  {
    name: 'get_post_discussion',
    description:
      'Comment tree for a root post via Hive bridge. Optional viewer for vote/reblog state.',
    httpEquivalent: 'GET /query/v1/posts/:author/:permlink/discussion',
    specPath: 'docs/apps/query-api/spec/post-discussion-endpoint.md',
  },
  {
    name: 'get_post_voters',
    description:
      'Paginated upvote/downvote list for a post or thread with per-voter USD value and profile.',
    httpEquivalent: 'GET /query/v1/posts/:author/:permlink/voters',
    specPath: 'docs/apps/query-api/spec/post-voters-endpoint.md',
  },
  {
    name: 'get_currency_market',
    description: 'Crypto market info (current + weekly).',
    httpEquivalent: 'GET /query/v1/currency/market',
  },
  {
    name: 'get_currency_fiat_rates',
    description: 'Latest fiat exchange rates for a base currency.',
    httpEquivalent: 'GET /query/v1/currency/rates/:base/latest',
  },
  {
    name: 'get_engine_rates',
    description: 'Hive Engine token rates (current + weekly window).',
    httpEquivalent: 'GET /query/v1/currency/engine/rates',
  },
  {
    name: 'get_engine_current',
    description: 'Current Hive Engine token aggregates.',
    httpEquivalent: 'GET /query/v1/currency/engine/current',
  },
  {
    name: 'get_engine_chart',
    description:
      'Hive Engine token price chart for a period (1d, 7d, 1m, 3m, 6m, 1y, 2y, all): points newest first with timestamp, period change, low/high USD.',
    httpEquivalent: 'GET /query/v1/currency/engine/chart',
    specPath: 'docs/apps/query-api/spec/currency-engine-chart.md',
  },
  {
    name: 'get_engine_pools_usd',
    description: 'USD scaling for Hive Engine swap pool symbols.',
    httpEquivalent: 'GET /query/v1/currency/engine/pools/usd',
  },
  {
    name: 'get_waiv_stats',
    description:
      'WAIV token stats: price, circulating/staked supply, market cap, tokenomics (inflation, rewards pool, development fund), holders and monthly active accounts.',
    httpEquivalent: 'GET /query/v1/waiv/stats',
    specPath: 'docs/apps/query-api/spec/waiv-endpoints.md',
  },
  {
    name: 'get_waiv_swaps',
    description:
      'Swap history of every account in the WAIV/SWAP.HIVE pool, newest first (cursor pagination).',
    httpEquivalent: 'GET /query/v1/waiv/swaps',
    specPath: 'docs/apps/query-api/spec/waiv-endpoints.md',
  },
  {
    name: 'search_obl_offers',
    description:
      'Search published OBL offers/requests by name, description, and tags. Each item has object_id: its signed_offer / signed_request page, or null.',
    httpEquivalent: 'GET /query/v1/obl/offers/search',
    specPath: 'docs/spec/open-business-layer.md',
  },
  {
    name: 'get_obl_offer',
    description:
      'Get one published OBL offer by offer_id (optional version), with object_id of its signed_offer / signed_request page (resolve_object it for the descriptions for people and agents).',
    httpEquivalent: 'GET /query/v1/obl/offers/:offerId',
    specPath: 'docs/spec/open-business-layer.md',
  },
  {
    name: 'list_obl_offer_versions',
    description: 'List every published version of one OBL offer, newest first (terms history).',
    httpEquivalent: 'GET /query/v1/obl/offers/:offerId/versions',
    specPath: 'docs/spec/obl/offer-objects.md',
  },
  {
    name: 'get_obl_ledger',
    description: 'Mutual Ledger drill-down for an account pair: contracts, invoices, payments, disputes, balance.',
    httpEquivalent: 'GET /query/v1/obl/ledger',
    specPath: 'docs/spec/obl/mutual-ledger.md',
  },
  {
    name: 'get_obl_balance',
    description: 'Per-pair USD balance in confirmed/pending/disputed states.',
    httpEquivalent: 'GET /query/v1/obl/balance',
    specPath: 'docs/spec/obl/mutual-ledger.md',
  },
  {
    name: 'convert_usd_to_waiv',
    description: 'Live USD→WAIV conversion using stored hive_engine_rates.',
    httpEquivalent: 'GET /query/v1/obl/convert/usd-to-waiv',
    specPath: 'docs/spec/obl/payments.md',
  },
  {
    name: 'get_obl_relationships',
    description: 'List OBL counterparties and per-pair balances for an account.',
    httpEquivalent: 'GET /query/v1/obl/relationships',
    specPath: 'docs/spec/open-business-layer.md',
  },
  {
    name: 'get_obl_arbitration',
    description: 'List open or resolved disputes assigned to an arbiter account.',
    httpEquivalent: 'GET /query/v1/obl/arbitration',
    specPath: 'docs/spec/obl/disputes.md',
  },
  {
    name: 'get_obl_contract',
    description: 'Get one OBL contract by contract_id.',
    httpEquivalent: 'GET /query/v1/obl/contracts/:contractId',
    specPath: 'docs/spec/open-business-layer.md',
  },
  {
    name: 'get_obl_service_order',
    description: 'Get one OBL service order by service_order_id with optional contract summary.',
    httpEquivalent: 'GET /query/v1/obl/service-orders/:serviceOrderId',
    specPath: 'docs/spec/obl/service-orders.md',
  },
  {
    name: 'get_obl_report',
    description: 'Get one OBL report by report_id with optional contract and service order.',
    httpEquivalent: 'GET /query/v1/obl/reports/:reportId',
    specPath: 'docs/spec/obl/reports.md',
  },
  {
    name: 'get_channels',
    description:
      'Viewer inbox: DM, group, and object channels the account belongs to. Requires viewer.',
    httpEquivalent: 'GET /query/v1/channels',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_channel_by_id',
    description: 'Channel detail for a member (or public object channel when allowed).',
    httpEquivalent: 'GET /query/v1/channels/:id',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_channel_by_alias',
    description: 'Resolve a channel by dm: or obj: alias.',
    httpEquivalent: 'GET /query/v1/channels/by-alias/:alias',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_channel_messages',
    description: 'Keyset-paginated message history for a channel the viewer can access.',
    httpEquivalent: 'POST /query/v1/channels/:id/messages',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_object_channel',
    description: 'Default object channel metadata for an object id.',
    httpEquivalent: 'GET /query/v1/objects/:object_id/channel',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_object_channel_messages',
    description:
      'Public object channel message feed with governance and viewer mute filters. Optional authors_only restricts to governance authors; authors_governance_object_id unions a second governance authors list.',
    httpEquivalent: 'POST /query/v1/objects/:object_id/channel/messages',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_object_activity_message',
    description:
      'One object activity message by message_id (permalink /object/:object_id/social/activity/:message_id). Same visibility as the activity feed: the message is in the object channel or links the object, and its author is not muted by governance or the viewer.',
    httpEquivalent: 'GET /query/v1/objects/:object_id/channel/messages/:message_id',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_followed_objects_messages',
    description:
      'Merged object-channel messages for every active object the account follows, newest coalesced publish time first. Optional authors_only restricts to governance authors; authors_governance_object_id unions a second governance authors list.',
    httpEquivalent: 'POST /query/v1/users/:name/following-objects/messages',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_followed_objects_threads',
    description:
      'Threads tagged (hashtags) with any active object the account follows, newest first. Each item lists the followed objects it is tagged with in `objects`. Optional viewer applies mutes and vote state.',
    httpEquivalent: 'POST /query/v1/users/:name/following-objects/threads',
    specPath: 'docs/apps/query-api/spec/followed-objects-feeds.md',
  },
  {
    name: 'get_followed_objects_updates',
    description:
      'Object updates across every active object the account follows, newest first, with approval percent, vote counts and a light `object` projection (name, avatar). Optional viewer populates viewer_vote.',
    httpEquivalent: 'POST /query/v1/users/:name/following-objects/updates',
    specPath: 'docs/apps/query-api/spec/followed-objects-feeds.md',
  },
  {
    name: 'check_object_activity_duplicate',
    description:
      'Preflight duplicate check for archival object activity before broadcasting message_create.',
    httpEquivalent:
      'POST /query/v1/objects/:object_id/channel/messages/dedup-check',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
  {
    name: 'get_memo_public_key',
    description: 'Public memo key for a Hive account (encrypt/decrypt addressing).',
    httpEquivalent: 'GET /query/v1/users/:account/memo-public-key',
    specPath: 'docs/apps/query-api/spec/osl-messaging.md',
  },
] as const;

export const REGISTERED_MCP_TOOL_NAMES: readonly string[] = QUERY_MCP_TOOL_CATALOG.map(
  (t) => t.name,
);

export function catalogDescription(toolName: string): string {
  const entry = QUERY_MCP_TOOL_CATALOG.find((t) => t.name === toolName);
  if (!entry) {
    throw new Error(`Missing QUERY_MCP_TOOL_CATALOG entry for tool: ${toolName}`);
  }
  return entry.description;
}
