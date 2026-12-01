export type GeoLookup = {
  countryCode: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracyRadiusKm: number | null;
};

export type ViewerLocationDto = {
  latitude: number;
  longitude: number;
  accuracyRadiusKm: number | null;
  countryCode: string | null;
};

export type ViewerLocationResponseDto = {
  location: ViewerLocationDto | null;
};
