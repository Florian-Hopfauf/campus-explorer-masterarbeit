// Pure turn-by-turn logic on top of the Mapbox Directions response (steps=true).

import { distanceMeters } from '@/modules/challenges/proximity';

import type { LngLat } from '../directions';

export type ManeuverStep = {
  instruction: string;
  /** e.g. 'depart' | 'turn' | 'arrive' */
  type: string;
  /** e.g. 'left' | 'right' | 'straight' */
  modifier?: string;
  maneuverPoint: LngLat;
  distanceMeters: number;
  durationSeconds: number;
};

export type RouteProgress = {
  /** index of the maneuver the user is walking toward */
  activeStepIndex: number;
  distanceToNextManeuver: number;
  remainingMeters: number;
  remainingSeconds: number;
  arrived: boolean;
  offRoute: boolean;
};

// Kept inside the check-in radius so "arrived" always implies "can check in".
export const ARRIVAL_RADIUS_METERS = 20;
export const STEP_ADVANCE_RADIUS_METERS = 15;
export const OFFROUTE_RADIUS_METERS = 30;
// Collapses float-rounding noise only, far below GPS accuracy.
const VERTEX_SNAP_METERS = 0.01;
// Estimates the leg to the next maneuver, which no Directions step covers.
export const WALKING_SPEED_MPS = 1.4;

type RawStep = {
  distance?: number;
  duration?: number;
  name?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
    instruction?: string;
    location?: LngLat;
  };
};

// Returns [] without steps, so a plain distance/time route stays valid.
export function parseSteps(route: unknown): ManeuverStep[] {
  const legs = (route as { legs?: { steps?: RawStep[] }[] } | null)?.legs;
  const steps = Array.isArray(legs) ? legs[0]?.steps : undefined;
  if (!Array.isArray(steps)) {
    return [];
  }
  const parsed: ManeuverStep[] = [];
  for (const step of steps) {
    const location = step.maneuver?.location;
    if (!Array.isArray(location) || location.length < 2) {
      continue;
    }
    parsed.push({
      // Not step.bannerInstructions: those announce the *following* maneuver,
      // so the text would contradict this step's arrow and distance.
      instruction: step.maneuver?.instruction ?? step.name ?? '',
      type: step.maneuver?.type ?? '',
      modifier: step.maneuver?.modifier,
      maneuverPoint: [location[0], location[1]],
      distanceMeters: step.distance ?? 0,
      durationSeconds: step.duration ?? 0,
    });
  }
  return parsed;
}

// `fromIndex` keeps advancement monotonic against GPS wobble. `destination`
// overrides the arrive maneuver, which Mapbox snaps onto the nearest routable
// way (can be tens of meters off). `extraPaths` count as on-route too.
export function computeProgress(
  position: LngLat,
  route: { coordinates: LngLat[]; steps?: ManeuverStep[] },
  fromIndex = 0,
  { destination, extraPaths = [] }: { destination?: LngLat; extraPaths?: LngLat[][] } = {}
): RouteProgress {
  const steps = route.steps ?? [];
  const n = steps.length;
  if (n === 0) {
    return {
      activeStepIndex: 0,
      distanceToNextManeuver: 0,
      remainingMeters: 0,
      remainingSeconds: 0,
      arrived: false,
      offRoute: false,
    };
  }

  const distanceToDestination = distanceMeters(position, destination ?? steps[n - 1].maneuverPoint);
  const arrived = distanceToDestination <= ARRIVAL_RADIUS_METERS;

  // Index 0 is depart, so guidance starts at 1; the last index is arrive.
  let idx = Math.min(Math.max(fromIndex, 1), n - 1);
  while (
    idx < n - 1 &&
    distanceMeters(position, steps[idx].maneuverPoint) <= STEP_ADVANCE_RADIUS_METERS
  ) {
    idx++;
  }

  const distanceToNextManeuver = distanceMeters(position, steps[idx].maneuverPoint);

  // steps[i].distance covers maneuver i to i+1; the arrive step has length 0.
  let remainingMeters = distanceToNextManeuver;
  let remainingSeconds = distanceToNextManeuver / WALKING_SPEED_MPS;
  for (let k = idx; k < n; k++) {
    remainingMeters += steps[k].distanceMeters;
    remainingSeconds += steps[k].durationSeconds;
  }

  const offRoute = [route.coordinates, ...extraPaths].every(
    (path) => distanceToPath(position, path) > OFFROUTE_RADIUS_METERS
  );

  return {
    activeStepIndex: idx,
    distanceToNextManeuver,
    remainingMeters,
    remainingSeconds,
    arrived,
    offRoute,
  };
}

export type PathProjection = {
  position: LngLat;
  /** i of the segment [path[i], path[i+1]] carrying the point */
  segmentIndex: number;
  distanceMeters: number;
};

// Local equirectangular projection in meters, accurate at campus scale.
export function projectOntoPath(point: LngLat, path: LngLat[]): PathProjection {
  if (path.length === 0) {
    return { position: point, segmentIndex: 0, distanceMeters: Infinity };
  }
  if (path.length === 1) {
    return {
      position: path[0],
      segmentIndex: 0,
      distanceMeters: distanceMeters(point, path[0]),
    };
  }
  const latRad = (point[1] * Math.PI) / 180;
  const mPerDegLat = 111132;
  const mPerDegLng = 111320 * Math.cos(latRad);
  const toXY = (c: LngLat): [number, number] => [
    (c[0] - point[0]) * mPerDegLng,
    (c[1] - point[1]) * mPerDegLat,
  ];

  let best: PathProjection = {
    position: path[0],
    segmentIndex: 0,
    distanceMeters: Infinity,
  };
  for (let i = 0; i < path.length - 1; i++) {
    const a = toXY(path[i]);
    const b = toXY(path[i + 1]);
    const abx = b[0] - a[0];
    const aby = b[1] - a[1];
    const lenSq = abx * abx + aby * aby;
    // Fraction along [a, b] of the perpendicular foot, clamped to the segment.
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (-a[0] * abx - a[1] * aby) / lenSq));
    const cx = a[0] + t * abx;
    const cy = a[1] + t * aby;
    const d = Math.hypot(cx, cy);
    if (d < best.distanceMeters) {
      best = {
        // Interpolated in lng/lat so the result lies exactly on the segment.
        position: [
          path[i][0] + t * (path[i + 1][0] - path[i][0]),
          path[i][1] + t * (path[i + 1][1] - path[i][1]),
        ],
        segmentIndex: i,
        distanceMeters: d,
      };
    }
  }
  return best;
}

export function distanceToPath(point: LngLat, path: LngLat[]): number {
  return projectOntoPath(point, path).distanceMeters;
}

// Absorbs small GPS scatter only; walking beside the path still shows.
export const SNAP_TO_ROUTE_METERS = 8;

// Display-only. Returns the same reference when not snapped (callers rely on
// reference stability).
export function snapToRoute(
  position: LngLat,
  paths: LngLat[][],
  toleranceMeters = SNAP_TO_ROUTE_METERS
): LngLat {
  let best: PathProjection | null = null;
  for (const path of paths) {
    const projection = projectOntoPath(position, path);
    if (projection.distanceMeters <= toleranceMeters && (!best || projection.distanceMeters < best.distanceMeters)) {
      best = projection;
    }
  }
  return best ? best.position : position;
}

// The part of the route still ahead, starting at the walker's foot point.
export function trimPathToRemaining(path: LngLat[], position: LngLat): LngLat[] {
  if (path.length < 2) {
    return path;
  }
  const { position: foot, segmentIndex } = projectOntoPath(position, path);
  const rest = path.slice(segmentIndex + 1);
  // On a vertex the foot would duplicate rest[0]; compared by distance since
  // the interpolated foot is a rounding hair off.
  if (rest.length > 0 && distanceMeters(foot, rest[0]) < VERTEX_SNAP_METERS) {
    return rest;
  }
  return [foot, ...rest];
}

// Short enough to follow corners, long enough to smooth GPS jitter.
export const ROUTE_LOOKAHEAD_METERS = 10;

// Null when there is no usable direction (route too short or at its end).
export function routeLookaheadBearing(
  position: LngLat,
  path: LngLat[],
  lookaheadMeters = ROUTE_LOOKAHEAD_METERS
): number | null {
  if (path.length < 2) {
    return null;
  }
  const target = interpolateAlongPath(trimPathToRemaining(path, position), lookaheadMeters).position;
  if (distanceMeters(position, target) < 1) {
    return null;
  }
  return bearing(position, target);
}

// Degrees clockwise from north (0–360).
export function bearing(from: LngLat, to: LngLat): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const dLng = toRad(to[0] - from[0]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

// Clamps to the endpoints outside [0, total length].
export function interpolateAlongPath(
  path: LngLat[],
  distance: number
): { position: LngLat; heading: number } {
  if (path.length === 0) {
    return { position: [0, 0], heading: 0 };
  }
  if (path.length === 1 || distance <= 0) {
    return { position: path[0], heading: path.length > 1 ? bearing(path[0], path[1]) : 0 };
  }
  let travelled = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const segLen = distanceMeters(path[i], path[i + 1]);
    if (travelled + segLen >= distance) {
      const t = segLen === 0 ? 0 : (distance - travelled) / segLen;
      return {
        position: [
          path[i][0] + t * (path[i + 1][0] - path[i][0]),
          path[i][1] + t * (path[i + 1][1] - path[i][1]),
        ],
        heading: bearing(path[i], path[i + 1]),
      };
    }
    travelled += segLen;
  }
  const last = path.length - 1;
  return { position: path[last], heading: bearing(path[last - 1], path[last]) };
}

export function pathLength(path: LngLat[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += distanceMeters(path[i], path[i + 1]);
  }
  return total;
}
