import {
  discoverBoxToMapBoundingBox,
  discoverBoxesEqual,
  extractDiscoverGeo,
  mapBoundingBoxToDiscoverBox,
  viewerAreaToDiscoverBox,
} from './discover-map';
import type { DiscoverBox } from './discover-url';

const SAMPLE_BOX: DiscoverBox = { swLng: -123.2, swLat: 49.1, neLng: -123.0, neLat: 49.3 };

describe('discover-map conversions', () => {
  it('maps NE to topPoint and SW to bottomPoint', () => {
    const mapBox = discoverBoxToMapBoundingBox(SAMPLE_BOX);
    expect(mapBox.topPoint).toEqual([-123.0, 49.3]);
    expect(mapBox.bottomPoint).toEqual([-123.2, 49.1]);
    expect(mapBoundingBoxToDiscoverBox(mapBox)).toEqual(SAMPLE_BOX);
  });

  it('treats sub-epsilon drift as equal', () => {
    const a = SAMPLE_BOX;
    const b: DiscoverBox = {
      swLng: a.swLng + 1e-6,
      swLat: a.swLat + 1e-6,
      neLng: a.neLng + 1e-6,
      neLat: a.neLat + 1e-6,
    };
    expect(discoverBoxesEqual(a, b)).toBe(true);
    expect(
      discoverBoxesEqual(a, {
        ...a,
        swLat: a.swLat + 1e-2,
      }),
    ).toBe(false);
  });
});

describe('extractDiscoverGeo', () => {
  it('returns null for missing or invalid geo', () => {
    expect(extractDiscoverGeo({})).toBeNull();
    expect(extractDiscoverGeo({ geo: null })).toBeNull();
    expect(extractDiscoverGeo({ geo: { latitude: '49.1', longitude: -123 } })).toBeNull();
    expect(extractDiscoverGeo({ geo: { latitude: NaN, longitude: -123 } })).toBeNull();
  });

  it('reads finite latitude and longitude', () => {
    expect(extractDiscoverGeo({ geo: { latitude: 49.1, longitude: -123.2 } })).toEqual({
      latitude: 49.1,
      longitude: -123.2,
    });
  });
});

describe('viewerAreaToDiscoverBox', () => {
  it('frames a square of the accuracy radius around the location', () => {
    const box = viewerAreaToDiscoverBox({ latitude: 0, longitude: 10, accuracyRadiusKm: 111.32 });
    expect(box.swLat).toBeCloseTo(-1);
    expect(box.swLng).toBeCloseTo(9);
    expect(box.neLat).toBeCloseTo(1);
    expect(box.neLng).toBeCloseTo(11);
  });

  it('widens the longitude span away from the equator', () => {
    const box = viewerAreaToDiscoverBox({ latitude: 60, longitude: 0, accuracyRadiusKm: 111.32 });
    expect(box.neLat - box.swLat).toBeCloseTo(2);
    expect(box.neLng - box.swLng).toBeCloseTo(4);
  });

  it('keeps a city match at the minimum radius and a country match at the maximum', () => {
    const city = viewerAreaToDiscoverBox({ latitude: 0, longitude: 0, accuracyRadiusKm: 1 });
    expect(city.neLat - city.swLat).toBeCloseTo((2 * 15) / 111.32);

    const country = viewerAreaToDiscoverBox({ latitude: 0, longitude: 0, accuracyRadiusKm: 5000 });
    expect(country.neLat - country.swLat).toBeCloseTo((2 * 1000) / 111.32);
  });

  it('uses the default radius when GeoIP has none', () => {
    const box = viewerAreaToDiscoverBox({ latitude: 0, longitude: 0, accuracyRadiusKm: null });
    expect(box.neLat - box.swLat).toBeCloseTo((2 * 50) / 111.32);
  });

  it('stays inside the Mercator latitude range and the longitude range', () => {
    const box = viewerAreaToDiscoverBox({ latitude: 84, longitude: 179, accuracyRadiusKm: 1000 });
    expect(box.neLat).toBe(85);
    expect(box.neLng).toBe(180);
    expect(box.swLat).toBeGreaterThan(-85);
    expect(box.swLng).toBeGreaterThanOrEqual(-180);
  });
});
