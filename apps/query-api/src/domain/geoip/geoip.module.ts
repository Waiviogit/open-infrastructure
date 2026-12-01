import { Module } from '@nestjs/common';
import { CountryResolverService } from './country-resolver.service';
import { GeoipLookupService } from './geoip-lookup.service';
import { GeoipReaderService } from './geoip-reader.service';
import { GetViewerLocationEndpoint } from './get-viewer-location.endpoint';

@Module({
  providers: [
    GeoipReaderService,
    GeoipLookupService,
    CountryResolverService,
    GetViewerLocationEndpoint,
  ],
  exports: [GeoipLookupService, CountryResolverService, GetViewerLocationEndpoint],
})
export class GeoipModule {}
