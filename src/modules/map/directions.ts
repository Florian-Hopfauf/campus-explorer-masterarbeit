// Walking directions via the Mapbox Directions API.

import i18next from 'i18next';

import { parseSteps, type ManeuverStep } from './navigation/route-steps';

export type LngLat = [number, number];

export type DirectionsLanguage = 'de' | 'en';

// English when i18next isn't initialized (e.g. in pure tests).
function activeLanguage(): DirectionsLanguage {
  return i18next.language?.startsWith('de') ? 'de' : 'en';
}

export type WalkingRoute = {
  coordinates: LngLat[];
  distanceMeters: number;
  durationSeconds: number;
  steps?: ManeuverStep[];
};

export function buildWalkingDirectionsUrl(
  origin: LngLat,
  destination: LngLat,
  accessToken: string,
  language: DirectionsLanguage = 'en'
): string {
  const coordinates = `${origin[0]},${origin[1]};${destination[0]},${destination[1]}`;
  const params = new URLSearchParams({
    geometries: 'geojson',
    overview: 'full',
    steps: 'true',
    language,
    access_token: accessToken,
  });
  return `https://api.mapbox.com/directions/v5/mapbox/walking/${coordinates}?${params.toString()}`;
}

export function parseDirectionsResponse(json: unknown): WalkingRoute | null {
  const routes = (json as { routes?: unknown[] } | null)?.routes;
  if (!Array.isArray(routes) || routes.length === 0) {
    return null;
  }
  const route = routes[0] as {
    distance?: number;
    duration?: number;
    geometry?: { coordinates?: LngLat[] };
  };
  const coordinates = route.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    return null;
  }
  const steps = parseSteps(route);
  return {
    coordinates,
    distanceMeters: route.distance ?? 0,
    durationSeconds: route.duration ?? 0,
    ...(steps.length > 0 ? { steps } : {}),
  };
}

export async function fetchWalkingRoute(
  origin: LngLat,
  destination: LngLat,
  accessToken: string,
  language: DirectionsLanguage = 'en'
): Promise<WalkingRoute | null> {
  const response = await fetch(
    buildWalkingDirectionsUrl(origin, destination, accessToken, language)
  );
  if (!response.ok) {
    throw new Error(`Directions request failed: ${response.status}`);
  }
  return parseDirectionsResponse(await response.json());
}

// Decimal separator follows the language ("1,2 km" in German).
export function formatDistance(
  meters: number,
  language: DirectionsLanguage = activeLanguage()
): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const km = new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(meters / 1000);
  return `${km} km`;
}

export function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `${minutes} min`;
}
