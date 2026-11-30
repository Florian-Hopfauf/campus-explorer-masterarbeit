import { act, renderHook } from '@testing-library/react-native';

import type { LngLat } from '@/modules/map/directions';
import { useSimulatedWalk } from '@/modules/map/navigation/use-simulated-walk';

// A straight path of roughly 140 m heading east.
const PATH: LngLat[] = [
  [8.02, 50.874],
  [8.022, 50.874],
];

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('pausing and resuming continues from where the walker stopped', async () => {
  const onPosition = jest.fn();
  const { rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) =>
      useSimulatedWalk({ path: PATH, enabled, speedMps: 10, onPosition }),
    { initialProps: { enabled: true } }
  );
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });
  const beforePause = onPosition.mock.calls[onPosition.mock.calls.length - 1][0] as LngLat;
  expect(beforePause[0]).toBeGreaterThan(PATH[0][0]);

  await rerender({ enabled: false });
  await rerender({ enabled: true });

  // The immediate emit on resume is the paused position, not the route start.
  const resumed = onPosition.mock.calls[onPosition.mock.calls.length - 1][0] as LngLat;
  expect(resumed[0]).toBeCloseTo(beforePause[0], 10);
});

test('a new path starts the walker from its beginning again', async () => {
  const onPosition = jest.fn();
  const { rerender } = await renderHook(
    ({ path }: { path: LngLat[] }) =>
      useSimulatedWalk({ path, enabled: true, speedMps: 10, onPosition }),
    { initialProps: { path: PATH } }
  );
  await act(async () => {
    jest.advanceTimersByTime(2000);
  });

  const fresh: LngLat[] = [
    [8.03, 50.874],
    [8.032, 50.874],
  ];
  await rerender({ path: fresh });
  const first = onPosition.mock.calls[onPosition.mock.calls.length - 1][0] as LngLat;
  expect(first).toEqual(fresh[0]);
});
