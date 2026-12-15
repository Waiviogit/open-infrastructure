import type { CurrencyQueryService } from '@opden-data-layer/currency';
import type { GetWaivStatsEndpoint, GetWaivSwapsEndpoint } from '../domain/waiv';
import type { CountryResolverService } from '../domain/geoip';
import type {
  OblConversionService,
  OblLedgerService,
  OblOffersService,
  OblRelationshipsService,
  OblArbitrationService,
} from '../domain/obl';
import type { GetDiscoverObjectsEndpoint } from '../domain/discover/get-discover-objects.endpoint';
import type { GetDiscoverTagCategoriesEndpoint } from '../domain/discover/get-discover-tag-categories.endpoint';
import type { GetDiscoverCategoriesEndpoint } from '../domain/discover/get-discover-categories.endpoint';
import type { GetDiscoverSectionsEndpoint } from '../domain/discover/get-discover-sections.endpoint';
import type { GetDiscoverUsersEndpoint } from '../domain/discover/get-discover-users.endpoint';
import type {
  GetPostByKeyEndpoint,
  GetPostDiscussionEndpoint,
  GetPostVotersEndpoint,
  GetUserBlogFeedEndpoint,
  GetUserBlogObjectFiltersEndpoint,
  GetObjectPostsFeedEndpoint,
  GetObjectFeaturedPostEndpoint,
  GetObjectThreadsFeedEndpoint,
  GetUserCommentsFeedEndpoint,
  GetUserMentionsFeedEndpoint,
  GetUserThreadsFeedEndpoint,
  GetUserActivityEndpoint,
  GetHomeFeedEndpoint,
} from '../domain/feed';
import type {
  GetHubActivityFeedEndpoint,
  GetHubFeedPresenceEndpoint,
  GetHubPostsFeedEndpoint,
  GetHubThreadsFeedEndpoint,
  GetHubUpdatesFeedEndpoint,
  GetUserFeedFilterObjectsEndpoint,
  GetUserFeedFilterUsersEndpoint,
  GetUserFeedFiltersEndpoint,
} from '../domain/hub-feed';
import type { GetObjectUpdatesFeedEndpoint } from '../domain/object-updates/get-object-updates-feed.endpoint';
import type { GetUpdateVotersEndpoint } from '../domain/object-updates/get-update-voters.endpoint';
import type {
  CheckObjectExistsEndpoint,
  GetObjectFavoritedByEndpoint,
  GetObjectOwnershipEndpoint,
  GetObjectByIdEndpoint,
  GetObjectHeadEndpoint,
  GetObjectFollowersEndpoint,
  GetObjectExpertsEndpoint,
  GetObjectRefListEndpoint,
  GetObjectFieldReferencesSummaryEndpoint,
  GetObjectFieldReferencesByTypeEndpoint,
  GetObjectRelatedAlbumEndpoint,
  GetObjectRelatedAlbumPreviewEndpoint,
  GetObjectOptionsEndpoint,
  GetNestedObjectsEndpoint,
} from '../domain/objects';
import type { GetInstacartRecipeLinkEndpoint } from '../domain/instacart';
import type {
  GetObjectByIdentifierEndpoint,
  GetPlaceDetailsEndpoint,
  GetPlacesSearchEndpoint,
} from '../domain/places';
import type { GetSearchCountsEndpoint } from '../domain/search/get-search-counts.endpoint';
import type { GetSearchEndpoint } from '../domain/search/get-search.endpoint';
import type { GetUserCategoriesEndpoint } from '../domain/categories/get-user-categories.endpoint';
import type { GetCategoryObjectsEndpoint } from '../domain/categories/get-category-objects.endpoint';
import type {
  GetUserShopFiltersEndpoint,
  GetUserShopObjectsEndpoint,
  GetUserShopSectionsEndpoint,
} from '../domain/shop';
import type {
  GetUserFollowersEndpoint,
  GetUserFollowingEndpoint,
  GetUserFollowingObjectsEndpoint,
  GetUserAuthorityGrantorsEndpoint,
  GetUserAuthorityGranteesEndpoint,
} from '../domain/social';
import type {
  GetUserFavoritesEndpoint,
  GetUserFavoritesTypesEndpoint,
  PostUserFavoritesMapEndpoint,
} from '../domain/favorites';
import type {
  GetUserExpertiseCountersEndpoint,
  GetUserExpertiseObjectsEndpoint,
} from '../domain/expertise';
import type { GetMemoPublicKeyEndpoint } from '../domain/messaging/get-memo-public-key.endpoint';
import type { GetChannelsEndpoint } from '../domain/messaging/get-channels.endpoint';
import type { GetChannelByIdEndpoint } from '../domain/messaging/get-channel-by-id.endpoint';
import type { GetChannelByAliasEndpoint } from '../domain/messaging/get-channel-by-alias.endpoint';
import type { GetChannelMessagesEndpoint } from '../domain/messaging/get-channel-messages.endpoint';
import type { CheckActivityDuplicateEndpoint } from '../domain/messaging/check-activity-duplicate.endpoint';
import type {
  GetObjectChannelEndpoint,
  GetObjectChannelMessagesEndpoint,
} from '../domain/messaging/get-object-channel.endpoint';
import type { GetObjectActivityMessageEndpoint } from '../domain/messaging/get-object-activity-message.endpoint';
import type { GetFollowedObjectsMessagesEndpoint } from '../domain/messaging/get-followed-objects-messages.endpoint';
import type { GetFollowedObjectsThreadsFeedEndpoint } from '../domain/feed/get-followed-objects-threads-feed.endpoint';
import type { GetFollowedObjectsUpdatesFeedEndpoint } from '../domain/object-updates/get-followed-objects-updates-feed.endpoint';
import type { GetUserProfileEndpoint, GetUserHeadEndpoint, GetUserAccountSidebarEndpoint, GetUserNotificationSettingsEndpoint } from '../domain/users';
import type {
  GetUserHiddenPostsEndpoint,
  GetUserMutedAccountsEndpoint,
} from '../domain/moderation';
import type {
  GetUserEngineTokenDelegationsEndpoint,
  GetUserHiveHpDelegationsEndpoint,
  GetUserHiveRcDelegationsEndpoint,
  GetUserHiveWalletEndpoint,
  GetUserWaivWalletEndpoint,
  GetUserWaivWalletHistoryEndpoint,
  GetUserEngineWalletEndpoint,
  GetUserEngineWalletHistoryEndpoint,
  GetUserEngineSwapListEndpoint,
  PostUserEngineSwapQuoteEndpoint,
  GetUserEngineDepositAddressEndpoint,
  GetUserEngineDepositListEndpoint,
  PostUserEngineWithdrawQuoteEndpoint,
  GetUserHiveWithdrawRangeEndpoint,
  GetHiveDepositCurrenciesEndpoint,
  GetUserHiveDepositRangeEndpoint,
  PostUserHiveDepositEstimateEndpoint,
  PostUserHiveDepositCreateEndpoint,
  GetUserHiveDepositStatusEndpoint,
  GetUserHiveDepositHistoryEndpoint,
  PostUserHiveWithdrawEstimateEndpoint,
  GetHiveAdvancedReportEndpoint,
  UpsertHiveWalletExemptionEndpoint,
} from '../domain/wallet';

export type McpRequestContext = {
  clientIp: string | null;
};

export interface McpToolDeps {
  countryResolver: CountryResolverService;
  clientIp: string | null;
  search: GetSearchEndpoint;
  searchCounts: GetSearchCountsEndpoint;
  discoverObjects: GetDiscoverObjectsEndpoint;
  discoverUsers: GetDiscoverUsersEndpoint;
  discoverTagCategories: GetDiscoverTagCategoriesEndpoint;
  discoverCategories: GetDiscoverCategoriesEndpoint;
  discoverSections: GetDiscoverSectionsEndpoint;
  getObjectById: GetObjectByIdEndpoint;
  getObjectHead: GetObjectHeadEndpoint;
  getNestedObjects: GetNestedObjectsEndpoint;
  checkObjectExists: CheckObjectExistsEndpoint;
  getObjectRefList: GetObjectRefListEndpoint;
  getObjectFieldReferencesSummary: GetObjectFieldReferencesSummaryEndpoint;
  getObjectFieldReferencesByType: GetObjectFieldReferencesByTypeEndpoint;
  getObjectOptions: GetObjectOptionsEndpoint;
  getInstacartRecipeLink: GetInstacartRecipeLinkEndpoint;
  placesSearch: GetPlacesSearchEndpoint;
  placeDetails: GetPlaceDetailsEndpoint;
  objectByIdentifier: GetObjectByIdentifierEndpoint;
  getObjectRelatedAlbumPreview: GetObjectRelatedAlbumPreviewEndpoint;
  getObjectRelatedAlbum: GetObjectRelatedAlbumEndpoint;
  getObjectFollowers: GetObjectFollowersEndpoint;
  getObjectExperts: GetObjectExpertsEndpoint;
  getObjectFavoritedBy: GetObjectFavoritedByEndpoint;
  getObjectOwnership: GetObjectOwnershipEndpoint;
  getObjectUpdatesFeed: GetObjectUpdatesFeedEndpoint;
  getObjectPostsFeed: GetObjectPostsFeedEndpoint;
  getObjectFeaturedPost: GetObjectFeaturedPostEndpoint;
  getObjectThreadsFeed: GetObjectThreadsFeedEndpoint;
  getUpdateVoters: GetUpdateVotersEndpoint;
  getUserProfile: GetUserProfileEndpoint;
  getUserHead: GetUserHeadEndpoint;
  getUserNotificationSettings: GetUserNotificationSettingsEndpoint;
  getUserAccountSidebar: GetUserAccountSidebarEndpoint;
  getUserBlogFeed: GetUserBlogFeedEndpoint;
  getUserBlogObjectFilters: GetUserBlogObjectFiltersEndpoint;
  getUserMentionsFeed: GetUserMentionsFeedEndpoint;
  getUserThreadsFeed: GetUserThreadsFeedEndpoint;
  getUserCommentsFeed: GetUserCommentsFeedEndpoint;
  getUserActivity: GetUserActivityEndpoint;
  getHomeFeed: GetHomeFeedEndpoint;
  getHubPostsFeed: GetHubPostsFeedEndpoint;
  getHubThreadsFeed: GetHubThreadsFeedEndpoint;
  getHubActivityFeed: GetHubActivityFeedEndpoint;
  getHubUpdatesFeed: GetHubUpdatesFeedEndpoint;
  getHubFeedPresence: GetHubFeedPresenceEndpoint;
  getUserFeedFilters: GetUserFeedFiltersEndpoint;
  getUserFeedFilterUsers: GetUserFeedFilterUsersEndpoint;
  getUserFeedFilterObjects: GetUserFeedFilterObjectsEndpoint;
  getUserWaivWallet: GetUserWaivWalletEndpoint;
  getUserWaivWalletHistory: GetUserWaivWalletHistoryEndpoint;
  getUserEngineWallet: GetUserEngineWalletEndpoint;
  getUserEngineWalletHistory: GetUserEngineWalletHistoryEndpoint;
  getUserEngineSwapList: GetUserEngineSwapListEndpoint;
  postUserEngineSwapQuote: PostUserEngineSwapQuoteEndpoint;
  getUserEngineDepositAddress: GetUserEngineDepositAddressEndpoint;
  getUserEngineDepositList: GetUserEngineDepositListEndpoint;
  postUserEngineWithdrawQuote: PostUserEngineWithdrawQuoteEndpoint;
  getUserEngineTokenDelegations: GetUserEngineTokenDelegationsEndpoint;
  getUserHiveHpDelegations: GetUserHiveHpDelegationsEndpoint;
  getUserHiveRcDelegations: GetUserHiveRcDelegationsEndpoint;
  getUserHiveWallet: GetUserHiveWalletEndpoint;
  getUserHiveWithdrawRange: GetUserHiveWithdrawRangeEndpoint;
  postUserHiveWithdrawEstimate: PostUserHiveWithdrawEstimateEndpoint;
  getHiveDepositCurrencies: GetHiveDepositCurrenciesEndpoint;
  getUserHiveDepositRange: GetUserHiveDepositRangeEndpoint;
  postUserHiveDepositEstimate: PostUserHiveDepositEstimateEndpoint;
  postUserHiveDepositCreate: PostUserHiveDepositCreateEndpoint;
  getUserHiveDepositStatus: GetUserHiveDepositStatusEndpoint;
  getUserHiveDepositHistory: GetUserHiveDepositHistoryEndpoint;
  getHiveAdvancedReport: GetHiveAdvancedReportEndpoint;
  upsertHiveWalletExemption: UpsertHiveWalletExemptionEndpoint;
  getUserFollowers: GetUserFollowersEndpoint;
  getUserHiddenPosts: GetUserHiddenPostsEndpoint;
  getUserMutedAccounts: GetUserMutedAccountsEndpoint;
  getUserFollowing: GetUserFollowingEndpoint;
  getUserFollowingObjects: GetUserFollowingObjectsEndpoint;
  getUserAuthorityGrantors: GetUserAuthorityGrantorsEndpoint;
  getUserAuthorityGrantees: GetUserAuthorityGranteesEndpoint;
  getUserFavoritesTypes: GetUserFavoritesTypesEndpoint;
  getUserFavorites: GetUserFavoritesEndpoint;
  postUserFavoritesMap: PostUserFavoritesMapEndpoint;
  getUserExpertiseCounters: GetUserExpertiseCountersEndpoint;
  getUserExpertiseObjects: GetUserExpertiseObjectsEndpoint;
  getUserCategories: GetUserCategoriesEndpoint;
  getCategoryObjects: GetCategoryObjectsEndpoint;
  getUserShopObjects: GetUserShopObjectsEndpoint;
  getUserShopSections: GetUserShopSectionsEndpoint;
  getUserShopFilters: GetUserShopFiltersEndpoint;
  getPostByKey: GetPostByKeyEndpoint;
  getPostDiscussion: GetPostDiscussionEndpoint;
  getPostVoters: GetPostVotersEndpoint;
  currencyQueries: CurrencyQueryService;
  getWaivStats: GetWaivStatsEndpoint;
  getWaivSwaps: GetWaivSwapsEndpoint;
  oblOffers: OblOffersService;
  oblLedger: OblLedgerService;
  oblConversion: OblConversionService;
  oblRelationships: OblRelationshipsService;
  oblArbitration: OblArbitrationService;
  getChannels: GetChannelsEndpoint;
  getChannelById: GetChannelByIdEndpoint;
  getChannelByAlias: GetChannelByAliasEndpoint;
  getChannelMessages: GetChannelMessagesEndpoint;
  getObjectChannel: GetObjectChannelEndpoint;
  getObjectChannelMessages: GetObjectChannelMessagesEndpoint;
  getObjectActivityMessage: GetObjectActivityMessageEndpoint;
  getFollowedObjectsMessages: GetFollowedObjectsMessagesEndpoint;
  getFollowedObjectsThreads: GetFollowedObjectsThreadsFeedEndpoint;
  getFollowedObjectsUpdates: GetFollowedObjectsUpdatesFeedEndpoint;
  checkObjectActivityDuplicate: CheckActivityDuplicateEndpoint;
  getMemoPublicKey: GetMemoPublicKeyEndpoint;
}
