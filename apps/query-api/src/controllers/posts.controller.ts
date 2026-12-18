import { Controller, Get, Header, NotFoundException, Param, Post, Query, Body } from '@nestjs/common';
import { type SupportedCurrency } from '@opden-data-layer/core';
import {
  GetPostByKeyEndpoint,
  GetPostDiscussionEndpoint,
  GetPostVotersEndpoint,
  GetHomeFeedEndpoint,
  type PostDiscussionResponseDto,
  type PostVotersPageDto,
  type SinglePostViewDto,
  type UserBlogFeedResponse,
  homeFeedBodySchema,
  type HomeFeedBody,
} from '../domain/feed';
import { postByKeyQuerySchema } from '../domain/feed/schemas/post-by-key-query.schema';
import { postVotersQuerySchema } from '../domain/feed/schemas/post-voters.schema';
import { CountryResolverService } from '../domain/geoip';
import { ReqClientIp } from '../http/client-ip.decorator';
import { ReqCurrency } from '../http/currency-query.decorator';
import { ReqGovernanceOverlay } from '../http/governance-overlay.decorator';
import { ReqLocale } from '../http/locale-header.decorator';
import { ReqViewer } from '../http/viewer-header.decorator';
import { ZodQueryPipe, ZodBodyPipe } from '../pipes';
import type { PostByKeyQuery } from '../domain/feed/schemas/post-by-key-query.schema';
import type { PostVotersQuery } from '../domain/feed/schemas/post-voters.schema';
import type { GovernanceOverlay } from '../domain/governance';

@Controller({ path: 'posts', version: '1' })
export class PostsController {
  constructor(
    private readonly getPostByKey: GetPostByKeyEndpoint,
    private readonly getPostDiscussion: GetPostDiscussionEndpoint,
    private readonly getPostVoters: GetPostVotersEndpoint,
    private readonly getHomeFeed: GetHomeFeedEndpoint,
    private readonly countryResolver: CountryResolverService,
  ) {}

  @Post('feed')
  async getHomeFeedRoute(
    @Body(new ZodBodyPipe(homeFeedBodySchema)) body: HomeFeedBody,
    @ReqLocale() locale: string,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
    @ReqViewer() viewer: string | undefined,
  ): Promise<UserBlogFeedResponse> {
    return this.getHomeFeed.execute(
      body,
      locale,
      governanceOverlay,
      viewer,
    );
  }

  @Get(':author/:permlink')
  async getPost(
    @Param('author') author: string,
    @Param('permlink') permlink: string,
    @ReqLocale() locale: string,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
    @ReqViewer() viewer: string | undefined,
    @ReqCurrency() currency: SupportedCurrency,
    @Query(new ZodQueryPipe(postByKeyQuerySchema)) query: PostByKeyQuery,
    @ReqClientIp() clientIp: string | null,
  ): Promise<SinglePostViewDto> {
    const result = await this.getPostByKey.execute(
      author,
      permlink,
      locale,
      governanceOverlay,
      viewer,
      currency,
      this.countryResolver.resolve(clientIp, query.country),
    );
    if (!result) {
      throw new NotFoundException(`Post not found: ${author}/${permlink}`);
    }
    return result;
  }

  @Get(':author/:permlink/voters')
  @Header('Cache-Control', 'no-store')
  async getVoters(
    @Param('author') author: string,
    @Param('permlink') permlink: string,
    @Query(new ZodQueryPipe(postVotersQuerySchema)) query: PostVotersQuery,
    @ReqCurrency() currency: SupportedCurrency,
    @ReqViewer() viewer: string | undefined,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
  ): Promise<PostVotersPageDto> {
    const result = await this.getPostVoters.execute(
      author,
      permlink,
      query,
      currency,
      viewer,
      governanceOverlay,
    );
    if (!result) {
      throw new NotFoundException(`Voters not found: ${author}/${permlink}`);
    }
    return result;
  }

  @Get(':author/:permlink/discussion')
  @Header('Cache-Control', 'no-store')
  async getDiscussion(
    @Param('author') author: string,
    @Param('permlink') permlink: string,
    @ReqViewer() viewer: string | undefined,
    @ReqCurrency() currency: SupportedCurrency,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
  ): Promise<PostDiscussionResponseDto> {
    const result = await this.getPostDiscussion.execute(
      author,
      permlink,
      viewer,
      currency,
      governanceOverlay,
    );
    if (!result) {
      throw new NotFoundException(`Discussion not found: ${author}/${permlink}`);
    }
    return result;
  }
}
