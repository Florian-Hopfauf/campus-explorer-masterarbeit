// Check-in by GPS proximity; no indoor positioning.
const EARTH_RADIUS_METERS = 6371000;

export function distanceMeters(a: [number, number], b: [number, number]): number {
  const [lng1, lat1] = a;
  const [lng2, lat2] = b;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Must stay above ARRIVAL_RADIUS_METERS so the arrival card never shows a locked check-in.
export const CHECK_IN_RADIUS_METERS = 25;

export function isWithinCheckInRange(
  user: [number, number],
  target: [number, number]
): boolean {
  return distanceMeters(user, target) <= CHECK_IN_RADIUS_METERS;
}
