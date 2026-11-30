import {
  buildWalkingDirectionsUrl,
  formatDistance,
  formatDuration,
  parseDirectionsResponse,
} from '@/modules/map/directions';

describe('buildWalkingDirectionsUrl', () => {
  it('builds a walking-profile Directions request with lng,lat coordinate order', () => {
    const url = buildWalkingDirectionsUrl([8.0221, 50.8742], [8.025, 50.876], 'pk.test');
    expect(url).toBe(
      'https://api.mapbox.com/directions/v5/mapbox/walking/8.0221,50.8742;8.025,50.876?geometries=geojson&overview=full&steps=true&language=en&access_token=pk.test'
    );
  });

  it('asks for maneuver texts in the given UI language', () => {
    const url = buildWalkingDirectionsUrl([8.0221, 50.8742], [8.025, 50.876], 'pk.test', 'de');
    expect(new URL(url).searchParams.get('language')).toBe('de');
  });
});

describe('parseDirectionsResponse', () => {
  it('extracts coordinates, distance and duration from the first route', () => {
    const json = {
      routes: [
        {
          distance: 342.7,
          duration: 256.1,
          geometry: {
            coordinates: [
              [8.0221, 50.8742],
              [8.0235, 50.8745],
              [8.025, 50.876],
            ],
          },
        },
      ],
    };
    expect(parseDirectionsResponse(json)).toEqual({
      coordinates: [
        [8.0221, 50.8742],
        [8.0235, 50.8745],
        [8.025, 50.876],
      ],
      distanceMeters: 342.7,
      durationSeconds: 256.1,
    });
  });

  it('returns null when there are no routes', () => {
    expect(parseDirectionsResponse({ routes: [] })).toBeNull();
    expect(parseDirectionsResponse({})).toBeNull();
    expect(parseDirectionsResponse(null)).toBeNull();
  });
});

describe('formatDistance', () => {
  it('shows meters below 1 km, rounded', () => {
    expect(formatDistance(342.7)).toBe('343 m');
  });

  it('shows kilometers with one decimal at/above 1 km', () => {
    expect(formatDistance(1234, 'en')).toBe('1.2 km');
  });

  it('uses the German decimal comma in the German UI', () => {
    expect(formatDistance(1234, 'de')).toBe('1,2 km');
    expect(formatDistance(342.7, 'de')).toBe('343 m');
  });
});

describe('formatDuration', () => {
  it('rounds to the nearest minute', () => {
    expect(formatDuration(256)).toBe('4 min');
  });

  it('never rounds down to zero minutes', () => {
    expect(formatDuration(20)).toBe('1 min');
  });
});
