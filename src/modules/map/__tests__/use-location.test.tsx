import { act, renderHook } from '@testing-library/react-native';
import type { SetStateAction } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import type { LngLat } from '@/modules/map/directions';
import { useLocationPermission, useLocationWatch } from '@/modules/map/use-location';

// babel-plugin-jest-hoist: factory may only reference variables named mock*.
const mockRequest = jest.fn();
const mockGet = jest.fn();
const mockLastKnown = jest.fn();
const mockRemove = jest.fn();
let mockWatchCallback: ((loc: { coords: { longitude: number; latitude: number } }) => void) | null =
  null;
const mockWatch = jest.fn(
  async (
    _options: unknown,
    cb: (loc: { coords: { longitude: number; latitude: number } }) => void
  ) => {
    mockWatchCallback = cb;
    return { remove: mockRemove };
  }
);

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: () => mockRequest(),
  getForegroundPermissionsAsync: () => mockGet(),
  getLastKnownPositionAsync: () => mockLastKnown(),
  watchPositionAsync: (options: unknown, cb: never) => mockWatch(options, cb),
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied' },
  Accuracy: { Balanced: 3, High: 4 },
}));

let mockDevFixedLocation: LngLat | null = null;
jest.mock('@/modules/map/dev-location', () => ({
  get DEV_FIXED_LOCATION() {
    return mockDevFixedLocation;
  },
}));

let appStateListener:((state: AppStateStatus) => void) | null = null;
const mockAppStateRemove = jest.fn();

beforeEach(() => {
  mockRequest.mockReset();
  mockGet.mockReset();
  mockLastKnown.mockReset().mockResolvedValue(null);
  mockWatch.mockClear();
  mockRemove.mockClear();
  mockAppStateRemove.mockClear();
  mockWatchCallback = null;
  mockDevFixedLocation = null;
  appStateListener = null;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListener = listener as (state: AppStateStatus) => void;
    return { remove: mockAppStateRemove } as never;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useLocationPermission', () => {
  test('asks only once the screen is focused', async () => {
    mockRequest.mockResolvedValue({ status: 'granted' });
    const { result, rerender } = await renderHook(
      ({ focused }: { focused: boolean }) => useLocationPermission(focused),
      { initialProps: { focused: false } }
    );
    expect(mockRequest).not.toHaveBeenCalled();
    expect(result.current).toBe('requesting');

    await rerender({ focused: true });
    await act(async () => {});
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(result.current).toBe('granted');
  });

  test('falls back to denied when the request throws', async () => {
    mockRequest.mockRejectedValue(new Error('no activity'));
    const { result } = await renderHook(() => useLocationPermission(true));
    await act(async () => {});
    expect(result.current).toBe('denied');
  });

  test('picks up a grant from the system settings when the app returns', async () => {
    mockRequest.mockResolvedValue({ status: 'denied' });
    const { result } = await renderHook(() => useLocationPermission(true));
    await act(async () => {});
    expect(result.current).toBe('denied');

    mockGet.mockResolvedValue({ status: 'granted' });
    await act(async () => {
      appStateListener?.('active');
    });
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(result.current).toBe('granted');
  });

  test('re-checks (without asking again) when the screen regains focus', async () => {
    mockRequest.mockResolvedValue({ status: 'denied' });
    const { result, rerender } = await renderHook(
      ({ focused }: { focused: boolean }) => useLocationPermission(focused),
      { initialProps: { focused: true } }
    );
    await act(async () => {});
    await rerender({ focused: false });
    expect(mockAppStateRemove).toHaveBeenCalled();

    mockGet.mockResolvedValue({ status: 'granted' });
    await rerender({ focused: true });
    await act(async () => {});
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(result.current).toBe('granted');
  });
});

describe('useLocationWatch', () => {
  function setup(initial: { active: boolean; precise?: boolean }) {
    let location: LngLat | null = null;
    const setUserLocation = jest.fn((next: SetStateAction<LngLat | null>) => {
      location = typeof next === 'function' ? next(location) : next;
    });
    return {
      get location() {
        return location;
      },
      setUserLocation,
      render: () =>
        renderHook(
          ({ active, precise }: { active: boolean; precise?: boolean }) =>
            useLocationWatch({ active, precise, setUserLocation }),
          { initialProps: initial }
        ),
    };
  }

  test('does nothing while inactive', async () => {
    const s = setup({ active: false });
    await s.render();
    await act(async () => {});
    expect(mockWatch).not.toHaveBeenCalled();
    expect(mockLastKnown).not.toHaveBeenCalled();
  });

  test('seeds from the last known fix, then follows a balanced 10 m watch', async () => {
    mockLastKnown.mockResolvedValue({ coords: { longitude: 8.02, latitude: 50.87 } });
    const s = setup({ active: true });
    await s.render();
    await act(async () => {});
    expect(s.location).toEqual([8.02, 50.87]);
    expect(mockWatch).toHaveBeenCalledWith(
      expect.objectContaining({ accuracy: 3, distanceInterval: 10 }),
      expect.any(Function)
    );

    await act(async () => {
      mockWatchCallback?.({ coords: { longitude: 8.03, latitude: 50.88 } });
    });
    expect(s.location).toEqual([8.03, 50.88]);
  });

  test('stops the watch when it becomes inactive (blur, navigation)', async () => {
    const s = setup({ active: true });
    const { rerender } = await s.render();
    await act(async () => {});
    expect(mockWatch).toHaveBeenCalledTimes(1);

    await rerender({ active: false });
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  test('a pinned dev position replaces GPS', async () => {
    mockDevFixedLocation = [8.021501, 50.874471];
    const s = setup({ active: true });
    await s.render();
    await act(async () => {});
    expect(s.location).toEqual([8.021501, 50.874471]);
    expect(mockLastKnown).not.toHaveBeenCalled();
    expect(mockWatch).not.toHaveBeenCalled();
  });

  test('switches to a high-accuracy watch while a check-in is pending, and back', async () => {
    const s = setup({ active: true, precise: true });
    const { rerender } = await s.render();
    await act(async () => {});
    expect(mockWatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ accuracy: 4, distanceInterval: 5 }),
      expect.any(Function)
    );

    await rerender({ active: true, precise: false });
    await act(async () => {});
    expect(mockRemove).toHaveBeenCalledTimes(1);
    expect(mockWatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ accuracy: 3, distanceInterval: 10 }),
      expect.any(Function)
    );
  });
});
