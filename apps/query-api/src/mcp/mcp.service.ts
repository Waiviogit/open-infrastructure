import { Injectable, Logger } from '@nestjs/common';
import { CurrencyQueryService } from '@opden-data-layer/currency';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Request, Response } from 'express';
import { GetUserCategoriesEndpoint } from '../domain/categories/get-user-categories.endpoint';
import {
  GetHubActivityFeedEndpoint,
  GetHubFeedPresenceEndpoint,
  GetHubPostsFeedEndpoint,
  GetHubThreadsFeedEndpoint,
  GetHubUpdatesFeedEndpoint,
  GetUserFeedFilterObjectsEndpoint,
  GetUserFeedFilterUsersEndpoint,
  GetUserFeedFiltersEndpoint,
} from '../domain/hub-feed';
import { GetCategoryObjectsEndpoint } from '../domain/categories/get-category-objects.endpoint';
import {
  GetDiscoverObjectsEndpoint,
  GetDiscoverTagCategoriesEndpoint,
  GetDiscoverCategoriesEndpoint,
  GetDiscoverSectionsEndpoint,
  GetDiscoverUsersEndpoint,
} from '../domain/discover';
import {
  GetPostByKeyEndpoint,
  GetPostDiscussionEndpoint,
  GetPostVotersEndpoint,
  GetUserBlogFeedEndpoint,
  GetUserBlogObjectFiltersEndpoint,
  GetUserCommentsFeedEndpoint,
  GetUserMentionsFeedEndpoint,
  GetUserThreadsFeedEndpoint,
  GetUserActivityEndpoint,
  GetHomeFeedEndpoint,
  GetObjectPostsFeedEndpoint,
  GetObjectFeaturedPostEndpoint,
  GetObjectThreadsFeedEndpoint,
  GetFollowedObjectsThreadsFeedEndpoint,
} from '../domain/feed';
import { GetObjectUpdatesFeedEndpoint } from '../domain/object-updates/get-object-updates-feed.endpoint';
import { GetUpdateVotersEndpoint } from '../domain/object-updates/get-update-voters.endpoint';
import { GetFollowedObjectsUpdatesFeedEndpoint } from '../domain/object-updates/get-followed-objects-updates-feed.endpoint';
import {
  CheckObjectExistsEndpoint,
  GetNestedObjectsEndpoint,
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
} from '../domain/objects';
import { GetInstacartRecipeLinkEndpoint } from '../domain/instacart';
import {
  GetObjectByIdentifierEndpoint,
  GetPlaceDetailsEndpoint,
  GetPlacesSearchEndpoint,
} from '../domain/places';
import { GetWaivStatsEndpoint, GetWaivSwapsEndpoint } from '../domain/waiv';
import { GetSearchCountsEndpoint } from '../domain/search/get-search-counts.endpoint';
import { GetSearchEndpoint } from '../domain/search/get-search.endpoint';
import {
  GetUserShopFiltersEndpoint,
  GetUserShopObjectsEndpoint,
  GetUserShopSectionsEndpoint,
} from '../domain/shop';
import {
  GetUserFollowersEndpoint,
  GetUserFollowingEndpoint,
  GetUserFollowingObjectsEndpoint,
  GetUserAuthorityGrantorsEndpoint,
  GetUserAuthorityGranteesEndpoint,
} from '../domain/social';
import {
  GetUserFavoritesEndpoint,
  GetUserFavoritesTypesEndpoint,
  PostUserFavoritesMapEndpoint,
} from '../domain/favorites';
import {
  GetUserExpertiseCountersEndpoint,
  GetUserExpertiseObjectsEndpoint,
} from '../domain/expertise';
import { GetUserProfileEndpoint, GetUserHeadEndpoint, GetUserAccountSidebarEndpoint, GetUserNotificationSettingsEndpoint } from '../domain/users';
import { GetUserHiddenPostsEndpoint, GetUserMutedAccountsEndpoint } from '../domain/moderation';
import {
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
import {
  OblArbitrationService,
  OblConversionService,
  OblLedgerService,
  OblOffersService,
  OblRelationshipsService,
} from '../domain/obl';
import {
  CheckActivityDuplicateEndpoint,
  GetChannelsEndpoint,
  GetChannelByIdEndpoint,
  GetChannelByAliasEndpoint,
  GetChannelMessagesEndpoint,
  GetObjectChannelEndpoint,
  GetObjectChannelMessagesEndpoint,
  GetObjectActivityMessageEndpoint,
  GetFollowedObjectsMessagesEndpoint,
  GetMemoPublicKeyEndpoint,
} from '../domain/messaging';
import { CountryResolverService } from '../domain/geoip';
import { QUERY_API_MCP_INSTRUCTIONS } from './mcp-instructions';
import { mcpRequestContextFromRequest } from './mcp-request-context';
import type { McpRequestContext, McpToolDeps } from './mcp-tool.deps';
import { registerAllMcpTools } from './register-all-tools';
import { registerQueryMcpResources } from './register-query-mcp-resources';

@Injectable()
export class McpService {
  private readonly logger = new Logger(McpService.name);

  constructor(
    private readonly search: GetSearchEndpoint,
    private readonly searchCounts: GetSearchCountsEndpoint,
    private readonly discoverObjects: GetDiscoverObjectsEndpoint,
    private readonly discoverUsers: GetDiscoverUsersEndpoint,
    private readonly discoverTagCategories: GetDiscoverTagCategoriesEndpoint,
    private readonly discoverCategories: GetDiscoverCategoriesEndpoint,
    private readonly discoverSections: GetDiscoverSectionsEndpoint,
    private readonly getObjectById: GetObjectByIdEndpoint,
    private readonly getObjectHead: GetObjectHeadEndpoint,
    private readonly getNestedObjects: GetNestedObjectsEndpoint,
    private readonly checkObjectExists: CheckObjectExistsEndpoint,
    private readonly getObjectRefList: GetObjectRefListEndpoint,
    private readonly getObjectFieldReferencesSummary: GetObjectFieldReferencesSummaryEndpoint,
    private readonly getObjectFieldReferencesByType: GetObjectFieldReferencesByTypeEndpoint,
    private readonly getObjectOptions: GetObjectOptionsEndpoint,
    private readonly getInstacartRecipeLink: GetInstacartRecipeLinkEndpoint,
    private readonly placesSearch: GetPlacesSearchEndpoint,
    private readonly placeDetails: GetPlaceDetailsEndpoint,
    private readonly objectByIdentifier: GetObjectByIdentifierEndpoint,
    private readonly getObjectRelatedAlbumPreview: GetObjectRelatedAlbumPreviewEndpoint,
    private readonly getObjectRelatedAlbum: GetObjectRelatedAlbumEndpoint,
    private readonly getObjectFollowers: GetObjectFollowersEndpoint,
    private readonly getObjectExperts: GetObjectExpertsEndpoint,
    private readonly getObjectFavoritedBy: GetObjectFavoritedByEndpoint,
    private readonly getObjectOwnership: GetObjectOwnershipEndpoint,
    private readonly getObjectUpdatesFeed: GetObjectUpdatesFeedEndpoint,
    private readonly getObjectPostsFeed: GetObjectPostsFeedEndpoint,
    private readonly getObjectFeaturedPost: GetObjectFeaturedPostEndpoint,
    private readonly getObjectThreadsFeed: GetObjectThreadsFeedEndpoint,
    private readonly getUpdateVoters: GetUpdateVotersEndpoint,
    private readonly getUserProfile: GetUserProfileEndpoint,
    private readonly getUserHead: GetUserHeadEndpoint,
    private readonly getUserNotificationSettings: GetUserNotificationSettingsEndpoint,
    private readonly getUserAccountSidebar: GetUserAccountSidebarEndpoint,
    private readonly getUserBlogFeed: GetUserBlogFeedEndpoint,
    private readonly getUserBlogObjectFilters: GetUserBlogObjectFiltersEndpoint,
    private readonly getUserMentionsFeed: GetUserMentionsFeedEndpoint,
    private readonly getUserThreadsFeed: GetUserThreadsFeedEndpoint,
    private readonly getUserCommentsFeed: GetUserCommentsFeedEndpoint,
    private readonly getUserActivity: GetUserActivityEndpoint,
    private readonly getUserWaivWallet: GetUserWaivWalletEndpoint,
    private readonly getUserWaivWalletHistory: GetUserWaivWalletHistoryEndpoint,
    private readonly getUserEngineWallet: GetUserEngineWalletEndpoint,
    private readonly getUserEngineWalletHistory: GetUserEngineWalletHistoryEndpoint,
    private readonly getUserEngineSwapList: GetUserEngineSwapListEndpoint,
    private readonly postUserEngineSwapQuote: PostUserEngineSwapQuoteEndpoint,
    private readonly getUserEngineDepositAddress: GetUserEngineDepositAddressEndpoint,
    private readonly getUserEngineDepositList: GetUserEngineDepositListEndpoint,
    private readonly postUserEngineWithdrawQuote: PostUserEngineWithdrawQuoteEndpoint,
    private readonly getUserEngineTokenDelegations: GetUserEngineTokenDelegationsEndpoint,
    private readonly getUserHiveHpDelegations: GetUserHiveHpDelegationsEndpoint,
    private readonly getUserHiveRcDelegations: GetUserHiveRcDelegationsEndpoint,
    private readonly getUserHiveWallet: GetUserHiveWalletEndpoint,
    private readonly getUserHiveWithdrawRange: GetUserHiveWithdrawRangeEndpoint,
    private readonly postUserHiveWithdrawEstimate: PostUserHiveWithdrawEstimateEndpoint,
    private readonly getHiveDepositCurrencies: GetHiveDepositCurrenciesEndpoint,
    private readonly getUserHiveDepositRange: GetUserHiveDepositRangeEndpoint,
    private readonly postUserHiveDepositEstimate: PostUserHiveDepositEstimateEndpoint,
    private readonly postUserHiveDepositCreate: PostUserHiveDepositCreateEndpoint,
    private readonly getUserHiveDepositStatus: GetUserHiveDepositStatusEndpoint,
    private readonly getUserHiveDepositHistory: GetUserHiveDepositHistoryEndpoint,
    private readonly getHiveAdvancedReport: GetHiveAdvancedReportEndpoint,
    private readonly upsertHiveWalletExemption: UpsertHiveWalletExemptionEndpoint,
    private readonly getUserFollowers: GetUserFollowersEndpoint,
    private readonly getUserHiddenPosts: GetUserHiddenPostsEndpoint,
    private readonly getUserMutedAccounts: GetUserMutedAccountsEndpoint,
    private readonly getUserFollowing: GetUserFollowingEndpoint,
    private readonly getUserFollowingObjects: GetUserFollowingObjectsEndpoint,
    private readonly getUserAuthorityGrantors: GetUserAuthorityGrantorsEndpoint,
    private readonly getUserAuthorityGrantees: GetUserAuthorityGranteesEndpoint,
    private readonly getUserFavoritesTypes: GetUserFavoritesTypesEndpoint,
    private readonly getUserFavorites: GetUserFavoritesEndpoint,
    private readonly postUserFavoritesMap: PostUserFavoritesMapEndpoint,
    private readonly getUserExpertiseCounters: GetUserExpertiseCountersEndpoint,
    private readonly getUserExpertiseObjects: GetUserExpertiseObjectsEndpoint,
    private readonly getUserCategories: GetUserCategoriesEndpoint,
    private readonly getCategoryObjects: GetCategoryObjectsEndpoint,
    private readonly getUserShopObjects: GetUserShopObjectsEndpoint,
    private readonly getUserShopSections: GetUserShopSectionsEndpoint,
    private readonly getUserShopFilters: GetUserShopFiltersEndpoint,
    private readonly getPostByKey: GetPostByKeyEndpoint,
    private readonly getPostDiscussion: GetPostDiscussionEndpoint,
    private readonly getPostVoters: GetPostVotersEndpoint,
    private readonly getHomeFeed: GetHomeFeedEndpoint,
    private readonly getHubPostsFeed: GetHubPostsFeedEndpoint,
    private readonly getHubThreadsFeed: GetHubThreadsFeedEndpoint,
    private readonly getHubActivityFeed: GetHubActivityFeedEndpoint,
    private readonly getHubUpdatesFeed: GetHubUpdatesFeedEndpoint,
    private readonly getHubFeedPresence: GetHubFeedPresenceEndpoint,
    private readonly getUserFeedFilters: GetUserFeedFiltersEndpoint,
    private readonly getUserFeedFilterUsers: GetUserFeedFilterUsersEndpoint,
    private readonly getUserFeedFilterObjects: GetUserFeedFilterObjectsEndpoint,
    private readonly currencyQueries: CurrencyQueryService,
    private readonly getWaivStats: GetWaivStatsEndpoint,
    private readonly getWaivSwaps: GetWaivSwapsEndpoint,
    private readonly oblOffers: OblOffersService,
    private readonly oblLedger: OblLedgerService,
    private readonly oblConversion: OblConversionService,
    private readonly oblRelationships: OblRelationshipsService,
    private readonly oblArbitration: OblArbitrationService,
    private readonly getChannels: GetChannelsEndpoint,
    private readonly getChannelById: GetChannelByIdEndpoint,
    private readonly getChannelByAlias: GetChannelByAliasEndpoint,
    private readonly getChannelMessages: GetChannelMessagesEndpoint,
    private readonly getObjectChannel: GetObjectChannelEndpoint,
    private readonly getObjectChannelMessages: GetObjectChannelMessagesEndpoint,
    private readonly getObjectActivityMessage: GetObjectActivityMessageEndpoint,
    private readonly getFollowedObjectsMessages: GetFollowedObjectsMessagesEndpoint,
    private readonly getFollowedObjectsThreads: GetFollowedObjectsThreadsFeedEndpoint,
    private readonly getFollowedObjectsUpdates: GetFollowedObjectsUpdatesFeedEndpoint,
    private readonly checkObjectActivityDuplicate: CheckActivityDuplicateEndpoint,
    private readonly getMemoPublicKey: GetMemoPublicKeyEndpoint,
    private readonly countryResolver: CountryResolverService,
  ) {}

  private buildDeps(): McpToolDeps {
    return {
      countryResolver: this.countryResolver,
      clientIp: null,
      search: this.search,
      searchCounts: this.searchCounts,
      discoverObjects: this.discoverObjects,
      discoverUsers: this.discoverUsers,
      discoverTagCategories: this.discoverTagCategories,
      discoverCategories: this.discoverCategories,
      discoverSections: this.discoverSections,
      getObjectById: this.getObjectById,
      getObjectHead: this.getObjectHead,
      getNestedObjects: this.getNestedObjects,
      checkObjectExists: this.checkObjectExists,
      getObjectRefList: this.getObjectRefList,
      getObjectFieldReferencesSummary: this.getObjectFieldReferencesSummary,
      getObjectFieldReferencesByType: this.getObjectFieldReferencesByType,
      getObjectOptions: this.getObjectOptions,
      getInstacartRecipeLink: this.getInstacartRecipeLink,
      placesSearch: this.placesSearch,
      placeDetails: this.placeDetails,
      objectByIdentifier: this.objectByIdentifier,
      getObjectRelatedAlbumPreview: this.getObjectRelatedAlbumPreview,
      getObjectRelatedAlbum: this.getObjectRelatedAlbum,
      getObjectFollowers: this.getObjectFollowers,
      getObjectExperts: this.getObjectExperts,
      getObjectFavoritedBy: this.getObjectFavoritedBy,
      getObjectOwnership: this.getObjectOwnership,
      getObjectUpdatesFeed: this.getObjectUpdatesFeed,
      getObjectPostsFeed: this.getObjectPostsFeed,
      getObjectFeaturedPost: this.getObjectFeaturedPost,
      getObjectThreadsFeed: this.getObjectThreadsFeed,
      getUpdateVoters: this.getUpdateVoters,
      getUserProfile: this.getUserProfile,
      getUserHead: this.getUserHead,
      getUserNotificationSettings: this.getUserNotificationSettings,
      getUserAccountSidebar: this.getUserAccountSidebar,
      getUserBlogFeed: this.getUserBlogFeed,
      getUserBlogObjectFilters: this.getUserBlogObjectFilters,
      getUserMentionsFeed: this.getUserMentionsFeed,
      getUserThreadsFeed: this.getUserThreadsFeed,
      getUserCommentsFeed: this.getUserCommentsFeed,
      getUserActivity: this.getUserActivity,
      getUserWaivWallet: this.getUserWaivWallet,
      getUserWaivWalletHistory: this.getUserWaivWalletHistory,
      getUserEngineWallet: this.getUserEngineWallet,
      getUserEngineWalletHistory: this.getUserEngineWalletHistory,
      getUserEngineSwapList: this.getUserEngineSwapList,
      postUserEngineSwapQuote: this.postUserEngineSwapQuote,
      getUserEngineDepositAddress: this.getUserEngineDepositAddress,
      getUserEngineDepositList: this.getUserEngineDepositList,
      postUserEngineWithdrawQuote: this.postUserEngineWithdrawQuote,
      getUserEngineTokenDelegations: this.getUserEngineTokenDelegations,
      getUserHiveHpDelegations: this.getUserHiveHpDelegations,
      getUserHiveRcDelegations: this.getUserHiveRcDelegations,
      getUserHiveWallet: this.getUserHiveWallet,
      getUserHiveWithdrawRange: this.getUserHiveWithdrawRange,
      postUserHiveWithdrawEstimate: this.postUserHiveWithdrawEstimate,
      getHiveDepositCurrencies: this.getHiveDepositCurrencies,
      getUserHiveDepositRange: this.getUserHiveDepositRange,
      postUserHiveDepositEstimate: this.postUserHiveDepositEstimate,
      postUserHiveDepositCreate: this.postUserHiveDepositCreate,
      getUserHiveDepositStatus: this.getUserHiveDepositStatus,
      getUserHiveDepositHistory: this.getUserHiveDepositHistory,
      getHiveAdvancedReport: this.getHiveAdvancedReport,
      upsertHiveWalletExemption: this.upsertHiveWalletExemption,
      getUserFollowers: this.getUserFollowers,
      getUserHiddenPosts: this.getUserHiddenPosts,
      getUserMutedAccounts: this.getUserMutedAccounts,
      getUserFollowing: this.getUserFollowing,
      getUserFollowingObjects: this.getUserFollowingObjects,
      getUserAuthorityGrantors: this.getUserAuthorityGrantors,
      getUserAuthorityGrantees: this.getUserAuthorityGrantees,
      getUserFavoritesTypes: this.getUserFavoritesTypes,
      getUserFavorites: this.getUserFavorites,
      postUserFavoritesMap: this.postUserFavoritesMap,
      getUserExpertiseCounters: this.getUserExpertiseCounters,
      getUserExpertiseObjects: this.getUserExpertiseObjects,
      getUserCategories: this.getUserCategories,
      getCategoryObjects: this.getCategoryObjects,
      getUserShopObjects: this.getUserShopObjects,
      getUserShopSections: this.getUserShopSections,
      getUserShopFilters: this.getUserShopFilters,
      getPostByKey: this.getPostByKey,
      getPostDiscussion: this.getPostDiscussion,
      getPostVoters: this.getPostVoters,
      getHomeFeed: this.getHomeFeed,
      getHubPostsFeed: this.getHubPostsFeed,
      getHubThreadsFeed: this.getHubThreadsFeed,
      getHubActivityFeed: this.getHubActivityFeed,
      getHubUpdatesFeed: this.getHubUpdatesFeed,
      getHubFeedPresence: this.getHubFeedPresence,
      getUserFeedFilters: this.getUserFeedFilters,
      getUserFeedFilterUsers: this.getUserFeedFilterUsers,
      getUserFeedFilterObjects: this.getUserFeedFilterObjects,
      currencyQueries: this.currencyQueries,
      getWaivStats: this.getWaivStats,
      getWaivSwaps: this.getWaivSwaps,
      oblOffers: this.oblOffers,
      oblLedger: this.oblLedger,
      oblConversion: this.oblConversion,
      oblRelationships: this.oblRelationships,
      oblArbitration: this.oblArbitration,
      getChannels: this.getChannels,
      getChannelById: this.getChannelById,
      getChannelByAlias: this.getChannelByAlias,
      getChannelMessages: this.getChannelMessages,
      getObjectChannel: this.getObjectChannel,
      getObjectChannelMessages: this.getObjectChannelMessages,
      getObjectActivityMessage: this.getObjectActivityMessage,
      getFollowedObjectsMessages: this.getFollowedObjectsMessages,
      getFollowedObjectsThreads: this.getFollowedObjectsThreads,
      getFollowedObjectsUpdates: this.getFollowedObjectsUpdates,
      checkObjectActivityDuplicate: this.checkObjectActivityDuplicate,
      getMemoPublicKey: this.getMemoPublicKey,
    };
  }

  private createServer(ctx: McpRequestContext): McpServer {
    const server = new McpServer(
      { name: 'query-api', version: '1.0.0' },
      {
        capabilities: { tools: {}, resources: {}, prompts: {} },
        instructions: QUERY_API_MCP_INSTRUCTIONS,
      },
    );
    registerAllMcpTools(server, { ...this.buildDeps(), clientIp: ctx.clientIp }, ctx);
    registerQueryMcpResources(server);
    return server;
  }

  async handle(req: Request, res: Response): Promise<void> {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const server = this.createServer(mcpRequestContextFromRequest(req));

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      this.logger.error((error as Error).message);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal error' },
          id: null,
        });
      }
    } finally {
      await transport.close().catch(() => undefined);
      await server.close().catch(() => undefined);
    }
  }
}
