import { Injectable } from '@nestjs/common';
import { GeoipLookupService } from './geoip-lookup.service';
import type { ViewerLocationResponseDto } from './geoip.types';

/**
 * Approximate caller location from GeoLite2-City for the initial camera of a map.
 * `location` is null when the IP is unknown, private, or the MMDB row has no coordinates.
 */
@Injectable()
export class GetViewerLocationEndpoint {
  constructor(private readonly geoip: GeoipLookupService) {}

  execute(clientIp: string | null): ViewerLocationResponseDto {
    if (!clientIp) {
      return { location: null };
    }
    const geo = this.geoip.lookup(clientIp);
    if (!geo || geo.latitude == null || geo.longitude == null) {
      return { location: null };
    }
    return {
      location: {
        latitude: geo.latitude,
        longitude: geo.longitude,
        accuracyRadiusKm: geo.accuracyRadiusKm,
        countryCode: geo.countryCode,
      },
    };
  }
}
