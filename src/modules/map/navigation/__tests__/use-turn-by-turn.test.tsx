import { act, renderHook } from '@testing-library/react-native';

import type { LngLat, WalkingRoute } from '@/modules/map/directions';
import { bearing } from '@/modules/map/navigation/route-steps';
import { useTurnByTurn } from '@/modules/map/navigation/use-turn-by-turn';

type HeadingSample = { trueHeading: number; magHeading: number; accuracy: number };
const mockCompassRemove = jest.fn();
let mockCompassCallback: ((h: HeadingSample) => void) | null = null;
const mockWatchHeadingAsync = jest.fn(async (cb: (h: HeadingSample) => void) => {
  mockCompassCallback = cb;
  return { remove: mockCompassRemove };
});

jest.mock('expo-location', () => ({
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  watchHeadingAsync: (cb: never) => mockWatchHeadingAsync(cb),
  Accuracy: { High: 4, Balanced: 3 },
}));

// No fused provider in Jest: the shared compass falls back to expo-location.
jest.mock('@/modules/ar/fused-heading', () => ({
  ...jest.requireActual('@/modules/ar/fused-heading'),
  startFusedHeading: async () => null,
}));

// Passes the selected heading straight through as the applied camera heading.
jest.mock('@/modules/map/navigation/use-navigation-camera', () => ({
  useNavigationCamera: jest.fn(({ heading }: { heading: number }) => heading),
}));

const ORIGIN: LngLat = [8.0221, 50.8742];
const TURN: LngLat = [8.0235, 50.8748];
const DEST: LngLat = [8.025, 50.876];
// The POI itself, a few meters off the snapped arrive point of the route.
const POI: LngLat = [8.02505, 50.87605];
// ~500 m east of the route: clearly off-route.
const OFF_ROUTE: LngLat = [8.03, 50.8742];

const ROUTE: WalkingRoute = {
  coordinates: [ORIGIN, TURN, DEST],
  distanceMeters: 260,
  durationSeconds: 190,
  steps: [
    { instruction: 'Go', type: 'depart', maneuverPoint: ORIGIN, distanceMeters: 120, durationSeconds: 90 },
    { instruction: 'Left', type: 'turn', modifier: 'left', maneuverPoint: TURN, distanceMeters: 140, durationSeconds: 100 },
    { instruction: 'Arrive', type: 'arrive', maneuverPoint: DEST, distanceMeters: 0, durationSeconds: 0 },
  ],
};

function directionsJson() {
  return {
    routes: [
      {
        distance: 300,
        duration: 220,
        geometry: { coordinates: [OFF_ROUTE, DEST] },
        legs: [
          {
            steps: [
              { distance: 300, duration: 220, maneuver: { type: 'depart', location: OFF_ROUTE } },
              { distance: 0, duration: 0, maneuver: { type: 'arrive', location: DEST } },
            ],
          },
        ],
      },
    ],
  };
}

let now = 1_000_000;
const mockFetch = jest.fn();

beforeEach(() => {
  now = 1_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN = 'pk.test';
  mockWatchHeadingAsync.mockClear();
  mockCompassRemove.mockClear();
  mockCompassCallback = null;
});

afterEach(() => {
  jest.restoreAllMocks();
});

type Props = { userLocation: LngLat | null };

async function renderTurnByTurn(permission: 'granted' | 'denied' = 'denied') {
  const hook = await renderHook(
    ({ userLocation }: Props) =>
      useTurnByTurn({
        cameraRef: { current: null },
        permission,
        userLocation,
        setUserLocation: () => {},
        language: 'de',
      }),
    { initialProps: { userLocation: ORIGIN } as Props }
  );
  return hook;
}

// Walk off the route long enough (past REROUTE_DELAY_MS) to trigger a reroute.
async function strayOffRoute(rerender: (props: Props) => Promise<void>) {
  await rerender({ userLocation: OFF_ROUTE });
  now += 6000;
  await rerender({ userLocation: [OFF_ROUTE[0] + 0.00001, OFF_ROUTE[1]] });
}

test('reroutes to the POI coordinate handed to startNavigation, in the UI language', async () => {
  mockFetch.mockResolvedValue({ ok: true, json: async () => directionsJson() });
  const { result, rerender } = await renderTurnByTurn();
  await act(async () => {
    result.current.startNavigation(ROUTE, POI);
  });
  await strayOffRoute(rerender);
  expect(mockFetch).toHaveBeenCalledTimes(1);
  const url = new URL(mockFetch.mock.calls[0][0] as string);
  expect(url.pathname).toContain(`${POI[0]},${POI[1]}`);
  expect(url.searchParams.get('language')).toBe('de');
});

test('a reroute that resolves after exiting does not restart navigation', async () => {
  let resolveFetch: (value: unknown) => void = () => {};
  mockFetch.mockReturnValue(
    new Promise((resolve) => {
      resolveFetch = resolve;
    })
  );
  const { result, rerender } = await renderTurnByTurn();
  await act(async () => {
    result.current.startNavigation(ROUTE, POI);
  });
  await strayOffRoute(rerender);
  expect(mockFetch).toHaveBeenCalledTimes(1);

  await act(async () => {
    result.current.exitNavigation();
  });
  await act(async () => {
    resolveFetch({ ok: true, json: async () => directionsJson() });
  });

  expect(result.current.navigating).toBe(false);
  expect(result.current.navRoute).toBeNull();
});

test('a failed reroute backs off instead of retrying on every GPS tick', async () => {
  mockFetch.mockRejectedValue(new Error('offline'));
  const { result, rerender } = await renderTurnByTurn();
  await act(async () => {
    result.current.startNavigation(ROUTE, POI);
  });
  await strayOffRoute(rerender);
  expect(mockFetch).toHaveBeenCalledTimes(1);

  // Next GPS tick shortly after the failure: no new request yet.
  now += 1000;
  await rerender({ userLocation: [OFF_ROUTE[0] + 0.00002, OFF_ROUTE[1]] });
  expect(mockFetch).toHaveBeenCalledTimes(1);

  // Once the delay has passed again, one retry.
  now += 5000;
  await rerender({ userLocation: [OFF_ROUTE[0] + 0.00003, OFF_ROUTE[1]] });
  expect(mockFetch).toHaveBeenCalledTimes(2);
});

test('an empty reroute result backs off as well', async () => {
  mockFetch.mockResolvedValue({ ok: true, json: async () => ({ routes: [] }) });
  const { result, rerender } = await renderTurnByTurn();
  await act(async () => {
    result.current.startNavigation(ROUTE, POI);
  });
  await strayOffRoute(rerender);
  expect(mockFetch).toHaveBeenCalledTimes(1);

  now += 1000;
  await rerender({ userLocation: [OFF_ROUTE[0] + 0.00002, OFF_ROUTE[1]] });
  expect(mockFetch).toHaveBeenCalledTimes(1);
});

async function startRealNavigation() {
  const hook = await renderTurnByTurn('granted');
  await act(async () => {
    hook.result.current.startNavigation(ROUTE, POI);
  });
  return hook;
}

test('uses the compass while standing still during real navigation', async () => {
  const { result } = await startRealNavigation();
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(1);
  await act(async () => {
    mockCompassCallback?.({ trueHeading: 180, magHeading: 178, accuracy: 3 });
  });
  expect(result.current.headingSource).toBe('compass');
  // The first sample is adopted unsmoothed.
  expect(result.current.cameraHeading).toBe(180);
});

test('falls back to the route bearing without compass and GPS course', async () => {
  const { result } = await startRealNavigation();
  expect(result.current.headingSource).toBe('route');
  expect(result.current.cameraHeading).toBeCloseTo(bearing(ORIGIN, TURN), 0);
});

test('simulated walk starts no compass watch and follows the simulation', async () => {
  const { result } = await startRealNavigation();
  const watchesBefore = mockWatchHeadingAsync.mock.calls.length;
  await act(async () => {
    result.current.toggleSimulate();
  });
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(watchesBefore);
  expect(result.current.headingSource).toBe('sim');
});

test('compass watch ends when navigation ends', async () => {
  const { result } = await startRealNavigation();
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(1);
  await act(async () => {
    result.current.exitNavigation();
  });
  expect(mockCompassRemove).toHaveBeenCalledTimes(1);
});

test('displayPosition snaps onto the route while the raw position drives progress', async () => {
  const { result, rerender } = await renderTurnByTurn();
  expect(result.current.displayPosition).toBe(ORIGIN); // not navigating: untouched
  await act(async () => {
    result.current.startNavigation(ROUTE, POI);
  });
  // ~5 m north of the first leg's start.
  const noisy: LngLat = [ORIGIN[0] + 0.00005, ORIGIN[1] + 0.00004];
  await rerender({ userLocation: noisy });
  const snapped = result.current.displayPosition!;
  expect(snapped).not.toBe(noisy);
  expect(Math.abs(snapped[1] - noisy[1])).toBeGreaterThan(0);
  // Stable reference while nothing changes.
  await rerender({ userLocation: noisy });
  expect(result.current.displayPosition).toBe(snapped);
  // Far off the route: unchanged.
  await rerender({ userLocation: OFF_ROUTE });
  expect(result.current.displayPosition).toBe(OFF_ROUTE);
});
