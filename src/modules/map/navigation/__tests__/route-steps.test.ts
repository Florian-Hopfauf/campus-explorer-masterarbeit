import type { LngLat } from '@/modules/map/directions';
import {
  ARRIVAL_RADIUS_METERS,
  bearing,
  computeProgress,
  distanceToPath,
  interpolateAlongPath,
  parseSteps,
  pathLength,
  projectOntoPath,
  routeLookaheadBearing,
  snapToRoute,
  trimPathToRemaining,
  WALKING_SPEED_MPS,
  type ManeuverStep,
} from '@/modules/map/navigation/route-steps';

// A short synthetic route heading roughly north-east, with a left turn in the
// middle and an arrival. Coordinates are lng,lat.
const ORIGIN: LngLat = [8.0221, 50.8742];
const TURN: LngLat = [8.0235, 50.8748];
const DEST: LngLat = [8.025, 50.876];

function sampleResponse() {
  return {
    legs: [
      {
        steps: [
          {
            distance: 120,
            duration: 90,
            name: 'Path',
            maneuver: { type: 'depart', modifier: undefined, location: ORIGIN, instruction: 'Head north-east' },
            bannerInstructions: [{ primary: { text: 'Turn left' } }],
          },
          {
            distance: 140,
            duration: 100,
            name: 'Adolf-Reichwein-Straße',
            maneuver: { type: 'turn', modifier: 'left', location: TURN, instruction: 'Turn left onto Adolf-Reichwein-Straße' },
            bannerInstructions: [{ primary: { text: 'You will arrive' } }],
          },
          {
            distance: 0,
            duration: 0,
            name: '',
            maneuver: { type: 'arrive', modifier: undefined, location: DEST, instruction: 'You have arrived' },
          },
        ],
      },
    ],
  };
}

describe('parseSteps', () => {
  it('takes the text from the same maneuver as type, modifier and point, not from the banner', () => {
    const steps = parseSteps(sampleResponse());
    expect(steps).toHaveLength(3);
    expect(steps[1]).toEqual<ManeuverStep>({
      instruction: 'Turn left onto Adolf-Reichwein-Straße',
      type: 'turn',
      modifier: 'left',
      maneuverPoint: TURN,
      distanceMeters: 140,
      durationSeconds: 100,
    });
  });

  it('falls back to the step name without a maneuver instruction', () => {
    const steps = parseSteps({
      legs: [
        {
          steps: [
            { distance: 5, duration: 4, name: 'Named Road', maneuver: { type: 'turn', location: ORIGIN } },
          ],
        },
      ],
    });
    expect(steps[0].instruction).toBe('Named Road');
  });

  it('returns [] when there are no legs/steps', () => {
    expect(parseSteps({})).toEqual([]);
    expect(parseSteps(null)).toEqual([]);
    expect(parseSteps({ legs: [{}] })).toEqual([]);
  });

  it('skips steps without a maneuver location', () => {
    const steps = parseSteps({ legs: [{ steps: [{ maneuver: {} }] }] });
    expect(steps).toEqual([]);
  });
});

// Shift a point `meters` due east (negative = west); equirectangular, campus scale.
function offsetEast([lng, lat]: LngLat, meters: number): LngLat {
  return [lng + meters / (111320 * Math.cos((lat * Math.PI) / 180)), lat];
}

describe('computeProgress', () => {
  const route = { coordinates: [ORIGIN, TURN, DEST], steps: parseSteps(sampleResponse()) };

  it('guides toward the first real maneuver (skips depart) at the start', () => {
    const p = computeProgress(ORIGIN, route);
    expect(p.activeStepIndex).toBe(1);
    expect(p.arrived).toBe(false);
    expect(p.remainingMeters).toBeGreaterThan(0);
    expect(p.remainingSeconds).toBeGreaterThan(0);
  });

  it('advances past a maneuver once within the advance radius', () => {
    const p = computeProgress(TURN, route);
    // At the turn point, that maneuver is passed → now guiding to arrive (2).
    expect(p.activeStepIndex).toBe(2);
  });

  it('never moves the active step backward below fromIndex', () => {
    const p = computeProgress(ORIGIN, route, 2);
    expect(p.activeStepIndex).toBe(2);
  });

  it('reports arrival within the arrival radius of the destination', () => {
    const p = computeProgress(DEST, route, 2);
    expect(p.arrived).toBe(true);
  });

  it('also arrives at the real destination when Mapbox snapped the arrive point away', () => {
    // Arrive maneuver snapped 28 m west of the marker; standing 10 m east of it.
    const marker: LngLat = [8.021026, 50.874011];
    const snapped = offsetEast(marker, -28);
    const here = offsetEast(marker, 10);
    const snappedRoute = {
      coordinates: [ORIGIN, snapped],
      steps: [
        { ...route.steps[0] },
        { ...route.steps[2], maneuverPoint: snapped },
      ],
    };
    expect(computeProgress(here, snappedRoute, 1, { destination: marker }).arrived).toBe(true);
    expect(computeProgress(here, snappedRoute, 1).arrived).toBe(false);
  });

  it('measures arrival at the destination only: near the snapped point but far from the marker is not arrived', () => {
    const marker: LngLat = [8.021026, 50.874011];
    const snapped = offsetEast(marker, -28);
    const here = offsetEast(snapped, 5); // 5 m from snapped, 33 m from marker
    const snappedRoute = {
      coordinates: [ORIGIN, snapped],
      steps: [
        { ...route.steps[0] },
        { ...route.steps[2], maneuverPoint: snapped },
      ],
    };
    expect(computeProgress(here, snappedRoute, 1).arrived).toBe(true);
    expect(computeProgress(here, snappedRoute, 1, { destination: marker }).arrived).toBe(false);
  });

  it('is not arrived far from the destination', () => {
    const far: LngLat = [8.05, 50.9];
    expect(computeProgress(far, route).arrived).toBe(false);
  });

  it('flags off-route when far from the polyline', () => {
    const off: LngLat = [8.03, 50.8742];
    expect(computeProgress(off, route).offRoute).toBe(true);
    expect(computeProgress(ORIGIN, route).offRoute).toBe(false);
  });

  it('treats a position on a curated shortcut as on-route', () => {
    // A path ~50 m south of the route, as with a shortcut Mapbox can't route over.
    const shortcut: LngLat[] = [[8.0218, 50.8737], [8.0224, 50.8737]];
    const onShortcut: LngLat = [8.0221, 50.8737];
    expect(computeProgress(onShortcut, route, 1, { extraPaths: [shortcut] }).offRoute).toBe(false);
    expect(computeProgress(onShortcut, route, 1).offRoute).toBe(true);
  });

  it('counts the leg to the next maneuver in the remaining time', () => {
    // On the final leg (after the last turn) only the walk to the arrive
    // point is left; the arrive step itself has duration 0.
    const midway: LngLat = [(TURN[0] + DEST[0]) / 2, (TURN[1] + DEST[1]) / 2];
    const p = computeProgress(midway, route, 2);
    expect(p.activeStepIndex).toBe(2);
    expect(p.remainingSeconds).toBeCloseTo(p.distanceToNextManeuver / WALKING_SPEED_MPS, 5);
    // Further away → more time left, not a constant.
    const nearTurn = computeProgress(TURN, route, 2);
    expect(nearTurn.remainingSeconds).toBeGreaterThan(p.remainingSeconds);
  });

  it('adds the leg to the next maneuver on top of the later step durations', () => {
    const p = computeProgress(ORIGIN, route);
    // steps[1] (100 s) + arrive (0 s) + walk from origin to the turn.
    expect(p.remainingSeconds).toBeCloseTo(100 + p.distanceToNextManeuver / WALKING_SPEED_MPS, 5);
  });

  it('handles a route without steps as a no-op progress', () => {
    const p = computeProgress(ORIGIN, { coordinates: [ORIGIN, DEST] });
    expect(p).toEqual({
      activeStepIndex: 0,
      distanceToNextManeuver: 0,
      remainingMeters: 0,
      remainingSeconds: 0,
      arrived: false,
      offRoute: false,
    });
  });
});

describe('distanceToPath', () => {
  it('is ~0 on the line and grows off it', () => {
    expect(distanceToPath(ORIGIN, [ORIGIN, DEST])).toBeLessThan(1);
    const off: LngLat = [8.03, 50.8742];
    expect(distanceToPath(off, [ORIGIN, DEST])).toBeGreaterThan(30);
  });
});

describe('bearing', () => {
  it('returns ~90° due east and ~0° due north', () => {
    expect(bearing([8.02, 50.87], [8.03, 50.87])).toBeCloseTo(90, 0);
    expect(bearing([8.02, 50.87], [8.02, 50.88])).toBeCloseTo(0, 0);
  });
});

describe('interpolateAlongPath', () => {
  const path: LngLat[] = [ORIGIN, TURN, DEST];

  it('returns the origin at distance 0', () => {
    expect(interpolateAlongPath(path, 0).position).toEqual(ORIGIN);
  });

  it('clamps to the destination beyond the total length', () => {
    const total = pathLength(path);
    expect(interpolateAlongPath(path, total + 1000).position).toEqual(DEST);
  });

  it('lands between endpoints partway along', () => {
    const total = pathLength(path);
    const { position } = interpolateAlongPath(path, total / 2);
    expect(position[0]).toBeGreaterThan(ORIGIN[0]);
    expect(position[0]).toBeLessThan(DEST[0]);
  });
});

describe('ARRIVAL_RADIUS_METERS', () => {
  it('is a sane campus-scale radius', () => {
    expect(ARRIVAL_RADIUS_METERS).toBeGreaterThan(0);
    expect(ARRIVAL_RADIUS_METERS).toBeLessThan(100);
  });
});

// An L-shaped path near campus: east along a latitude line, then north.
const corner: LngLat = [8.0221, 50.8742];
const lPath: LngLat[] = [
  [8.021, 50.8742],
  corner,
  [8.0221, 50.8755],
];

describe('projectOntoPath', () => {
  it('projects a point beside the first segment onto that segment', () => {
    // Slightly north of the first (east-running) segment's midpoint.
    const projection = projectOntoPath([8.02155, 50.87424], lPath);
    expect(projection.segmentIndex).toBe(0);
    // The foot of the perpendicular sits on the segment's latitude.
    expect(projection.position[1]).toBeCloseTo(50.8742, 5);
    expect(projection.position[0]).toBeCloseTo(8.02155, 5);
    expect(projection.distanceMeters).toBeLessThan(10);
  });

  it('clamps to the nearest endpoint for a point beyond the path end', () => {
    const projection = projectOntoPath([8.0221, 50.877], lPath);
    expect(projection.segmentIndex).toBe(1);
    expect(projection.position).toEqual([8.0221, 50.8755]);
  });

  it('reports the same distance as distanceToPath (one source of truth)', () => {
    const point: LngLat = [8.0218, 50.8748];
    expect(projectOntoPath(point, lPath).distanceMeters).toBeCloseTo(
      distanceToPath(point, lPath),
      6
    );
  });
});

describe('trimPathToRemaining', () => {
  it('drops the walked part and starts the line at the current position', () => {
    // Standing on the corner: segment 0 is behind us, segment 1 ahead.
    const trimmed = trimPathToRemaining(lPath, corner);
    expect(trimmed).toHaveLength(2);
    expect(trimmed[0][0]).toBeCloseTo(corner[0], 5);
    expect(trimmed[0][1]).toBeCloseTo(corner[1], 5);
    expect(trimmed[1]).toEqual([8.0221, 50.8755]);
  });

  it('keeps the whole path (bar the projected start) at the origin', () => {
    const trimmed = trimPathToRemaining(lPath, lPath[0]);
    expect(trimmed).toHaveLength(3);
    expect(trimmed[2]).toEqual([8.0221, 50.8755]);
  });

  it('leaves just the destination once the walker is at the end', () => {
    const trimmed = trimPathToRemaining(lPath, [8.0221, 50.8755]);
    // The last point is the interpolated foot, so compare by closeness.
    expect(trimmed).toHaveLength(1);
    expect(trimmed[0][0]).toBeCloseTo(8.0221, 5);
    expect(trimmed[0][1]).toBeCloseTo(50.8755, 5);
  });

  it('returns the path unchanged when it is too short to trim', () => {
    expect(trimPathToRemaining([], [8, 50])).toEqual([]);
    expect(trimPathToRemaining([[8, 50]], [8, 50])).toEqual([[8, 50]]);
  });
});

// ~111 m per 0.001° latitude. The route runs north, then turns east.
describe('routeLookaheadBearing', () => {
  const A: LngLat = [8.02, 50.87];
  const B: LngLat = [8.02, 50.871];
  const C: LngLat = [8.021, 50.871];

  it('points along a straight route', () => {
    expect(routeLookaheadBearing(A, [A, B])).toBeCloseTo(0, 0);
  });

  it('cuts the corner when a turn lies within the lookahead', () => {
    const nearCorner: LngLat = [8.02, 50.87096]; // ~4 m before B, then east
    const b = routeLookaheadBearing(nearCorner, [A, B, C])!;
    expect(b).toBeGreaterThan(30);
    expect(b).toBeLessThan(90);
  });

  it('points back onto the route from beside it', () => {
    const west: LngLat = [8.0198, 50.8705]; // ~14 m west of the line
    const b = routeLookaheadBearing(west, [A, B])!;
    expect(b).toBeGreaterThan(0);
    expect(b).toBeLessThan(90);
  });

  it('returns null at the end of the route', () => {
    expect(routeLookaheadBearing(B, [A, B])).toBeNull();
    expect(routeLookaheadBearing(A, [A])).toBeNull();
  });
});

describe('snapToRoute', () => {
  const line: LngLat[] = [
    [8.02, 50.874],
    [8.022, 50.874],
  ];

  it('snaps a position a few meters off onto the line', () => {
    // ~5 m north of the line.
    const snapped = snapToRoute([8.021, 50.874045], [line]);
    expect(snapped[1]).toBeCloseTo(50.874, 6);
    expect(snapped[0]).toBeCloseTo(8.021, 6);
  });

  it('leaves a position ~12 m beside the path unchanged (tolerance is 8 m)', () => {
    const beside: LngLat = [8.021, 50.874108]; // ~12 m north
    expect(snapToRoute(beside, [line])).toBe(beside);
  });

  it('returns the same reference beyond the tolerance', () => {
    const far: LngLat = [8.021, 50.874225]; // ~25 m north
    expect(snapToRoute(far, [line])).toBe(far);
  });

  it('prefers the nearer of two paths', () => {
    const other: LngLat[] = [
      [8.02, 50.87403],
      [8.022, 50.87403],
    ];
    const snapped = snapToRoute([8.021, 50.87404], [line, other]);
    expect(snapped[1]).toBeCloseTo(50.87403, 6);
  });

  it('returns the same reference without paths', () => {
    const p: LngLat = [8.021, 50.874];
    expect(snapToRoute(p, [])).toBe(p);
  });
});
