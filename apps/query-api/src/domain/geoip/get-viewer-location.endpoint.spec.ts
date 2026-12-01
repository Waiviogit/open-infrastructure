import { GetViewerLocationEndpoint } from './get-viewer-location.endpoint';
import type { GeoipLookupService } from './geoip-lookup.service';
import type { GeoLookup } from './geoip.types';

describe('GetViewerLocationEndpoint', () => {
  function endpointWith(row: GeoLookup | null): {
    endpoint: GetViewerLocationEndpoint;
    lookup: jest.Mock;
  } {
    const lookup = jest.fn().mockReturnValue(row);
    const endpoint = new GetViewerLocationEndpoint({
      lookup,
    } as unknown as GeoipLookupService);
    return { endpoint, lookup };
  }

  it('returns the coordinates, accuracy radius and country of the client IP', () => {
    const { endpoint, lookup } = endpointWith({
      countryCode: 'CA',
      latitude: 49.25,
      longitude: -123.1,
      accuracyRadiusKm: 20,
    });

    expect(endpoint.execute('8.8.8.8')).toEqual({
      location: {
        latitude: 49.25,
        longitude: -123.1,
        accuracyRadiusKm: 20,
        countryCode: 'CA',
      },
    });
    expect(lookup).toHaveBeenCalledWith('8.8.8.8');
  });

  it('returns no location without a client IP', () => {
    const { endpoint, lookup } = endpointWith(null);

    expect(endpoint.execute(null)).toEqual({ location: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it('returns no location when the IP is not in the database', () => {
    const { endpoint } = endpointWith(null);

    expect(endpoint.execute('10.0.0.1')).toEqual({ location: null });
  });

  it('returns no location when the row has a country but no coordinates', () => {
    const { endpoint } = endpointWith({
      countryCode: 'DE',
      latitude: null,
      longitude: null,
      accuracyRadiusKm: null,
    });

    expect(endpoint.execute('9.9.9.9')).toEqual({ location: null });
  });
});
