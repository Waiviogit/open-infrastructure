import { Controller, Get, Query } from '@nestjs/common';
import {
  GetDiscoverCategoriesEndpoint,
  GetDiscoverObjectsEndpoint,
  GetDiscoverSectionsEndpoint,
  GetDiscoverTagCategoriesEndpoint,
  GetDiscoverUsersEndpoint,
  discoverCategoriesQuerySchema,
  discoverObjectsQuerySchema,
  discoverSectionsQuerySchema,
  discoverTagCategoriesQuerySchema,
  discoverUsersQuerySchema,
  type DiscoverCategoriesQuery,
  type DiscoverCategoriesResponseDto,
  type DiscoverObjectsQuery,
  type DiscoverObjectsResponseDto,
  type DiscoverSectionsQuery,
  type DiscoverSectionsResponseDto,
  type DiscoverTagCategoriesQuery,
  type DiscoverTagCategoriesResponseDto,
  type DiscoverUsersQuery,
  type DiscoverUsersResponseDto,
} from '../domain/discover';
import {
  CountryResolverService,
  GetViewerLocationEndpoint,
  type ViewerLocationResponseDto,
} from '../domain/geoip';
import { ReqClientIp } from '../http/client-ip.decorator';
import { ReqGovernanceOverlay } from '../http/governance-overlay.decorator';
import { ReqLocale } from '../http/locale-header.decorator';
import { ReqViewer } from '../http/viewer-header.decorator';
import { ZodQueryPipe } from '../pipes';
import type { GovernanceOverlay } from '../domain/governance';

@Controller({ path: 'discover', version: ['1', '2'] })
export class DiscoverController {
  constructor(
    private readonly getDiscoverObjects: GetDiscoverObjectsEndpoint,
    private readonly getDiscoverUsers: GetDiscoverUsersEndpoint,
    private readonly getDiscoverTagCategories: GetDiscoverTagCategoriesEndpoint,
    private readonly getDiscoverCategories: GetDiscoverCategoriesEndpoint,
    private readonly getDiscoverSections: GetDiscoverSectionsEndpoint,
    private readonly countryResolver: CountryResolverService,
    private readonly getViewerLocation: GetViewerLocationEndpoint,
  ) {}

  @Get('objects')
  async objects(
    @Query(new ZodQueryPipe(discoverObjectsQuerySchema)) query: DiscoverObjectsQuery,
    @ReqLocale() locale: string,
    @ReqViewer() viewer: string | undefined,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
    @ReqClientIp() clientIp: string | null,
  ): Promise<DiscoverObjectsResponseDto> {
    return this.getDiscoverObjects.execute({
      query,
      locale,
      viewerAccount: viewer,
      governanceOverlay,
      countryCode: this.countryResolver.resolve(clientIp, query.country),
    });
  }

  /** Approximate caller location (GeoIP) for the initial Discover map camera. */
  @Get('viewer-location')
  viewerLocation(@ReqClientIp() clientIp: string | null): ViewerLocationResponseDto {
    return this.getViewerLocation.execute(clientIp);
  }

  @Get('users')
  async users(
    @Query(new ZodQueryPipe(discoverUsersQuerySchema)) query: DiscoverUsersQuery,
    @ReqViewer() viewer: string | undefined,
  ): Promise<DiscoverUsersResponseDto> {
    return this.getDiscoverUsers.execute({ query, viewerAccount: viewer });
  }

  @Get('tag-categories')
  async tagCategories(
    @Query(new ZodQueryPipe(discoverTagCategoriesQuerySchema)) query: DiscoverTagCategoriesQuery,
  ): Promise<DiscoverTagCategoriesResponseDto> {
    return this.getDiscoverTagCategories.execute({ query });
  }

  @Get('categories')
  async categories(
    @Query(new ZodQueryPipe(discoverCategoriesQuerySchema)) query: DiscoverCategoriesQuery,
  ): Promise<DiscoverCategoriesResponseDto> {
    return this.getDiscoverCategories.execute({ query });
  }

  @Get('sections')
  async sections(
    @Query(new ZodQueryPipe(discoverSectionsQuerySchema)) query: DiscoverSectionsQuery,
    @ReqLocale() locale: string,
    @ReqViewer() viewer: string | undefined,
    @ReqGovernanceOverlay() governanceOverlay: GovernanceOverlay | undefined,
    @ReqClientIp() clientIp: string | null,
  ): Promise<DiscoverSectionsResponseDto> {
    return this.getDiscoverSections.execute({
      query,
      locale,
      viewerAccount: viewer,
      governanceOverlay,
      countryCode: this.countryResolver.resolve(clientIp, query.country),
    });
  }
}
