import { renderHook } from '@testing-library/react-native';

import type { LngLat } from '@/modules/map/directions';
import {
  NAV_CAMERA_ROTATE_MS,
  useNavigationCamera,
} from '@/modules/map/navigation/use-navigation-camera';

const A: LngLat = [8.0221, 50.8742];
const B: LngLat = [8.0222, 50.8743];

type Props = { position: LngLat; heading: number; active: boolean };

test('damps small turns, rotates fast in place, moves slow, re-centers on reactivation', async () => {
  const setCamera = jest.fn();
  const cameraRef = { current: { setCamera } } as never;
  const { result, rerender } = await renderHook(
    ({ position, heading, active }: Props) =>
      useNavigationCamera({ cameraRef, position, heading, active }),
    { initialProps: { position: A, heading: 10, active: true } }
  );
  const last = () => setCamera.mock.calls[setCamera.mock.calls.length - 1][0];
  expect(setCamera).toHaveBeenCalledTimes(1);
  expect(last()).toMatchObject({ heading: 10, animationDuration: 600 });

  // Below the step: the camera keeps its heading, no new camera call.
  await rerender({ position: A, heading: 12, active: true });
  expect(setCamera).toHaveBeenCalledTimes(1);
  expect(result.current).toBe(10);

  // Turning in place: short rotation.
  await rerender({ position: A, heading: 20, active: true });
  expect(last()).toMatchObject({ heading: 20, animationDuration: NAV_CAMERA_ROTATE_MS });
  expect(result.current).toBe(20);

  // A position tick keeps the 600 ms move.
  await rerender({ position: B, heading: 20, active: true });
  expect(last()).toMatchObject({ centerCoordinate: B, animationDuration: 600 });

  // Following off, then back on at the same spot: re-centers.
  await rerender({ position: B, heading: 20, active: false });
  const calls = setCamera.mock.calls.length;
  await rerender({ position: B, heading: 20, active: true });
  expect(setCamera).toHaveBeenCalledTimes(calls + 1);
  expect(last()).toMatchObject({ centerCoordinate: B, animationDuration: 600 });
});
