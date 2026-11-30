import { DEV_BUILD } from '@/constants/dev-build';
import type { LngLat } from './directions';

const LNG_LAT = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/;

// `EXPO_PUBLIC_DEV_FIXED_LOCATION="lng,lat"` pins the position for testing off
// campus. Dev builds only; invalid values are ignored with a warning.
export function parseDevFixedLocation(raw: string | undefined, dev: boolean): LngLat | null {
  if (!dev || !raw) {
    return null;
  }
  const match = LNG_LAT.exec(raw);
  const lng = Number(match?.[1]);
  const lat = Number(match?.[2]);
  if (!match || Math.abs(lng) > 180 || Math.abs(lat) > 90) {
    console.warn(`EXPO_PUBLIC_DEV_FIXED_LOCATION ignored, expected "lng,lat": ${raw}`);
    return null;
  }
  return [lng, lat];
}

export const DEV_FIXED_LOCATION = parseDevFixedLocation(
  process.env.EXPO_PUBLIC_DEV_FIXED_LOCATION,
  DEV_BUILD
);
