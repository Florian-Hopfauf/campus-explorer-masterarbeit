import { act, renderHook } from '@testing-library/react-native';

import { useCompassHeading } from '@/modules/ar/use-compass-heading';

// jest.mock factories may only reference variables prefixed with "mock".
const mockRemove = jest.fn();
let mockHeadingCallback:
  | ((h: { trueHeading: number; magHeading: number; accuracy: number }) => void)
  | null = null;
const mockWatchHeadingAsync = jest.fn(
  async (cb: (h: { trueHeading: number; magHeading: number; accuracy: number }) => void) => {
    mockHeadingCallback = cb;
    return { remove: mockRemove };
  }
);

jest.mock('expo-location', () => ({
  watchHeadingAsync: (cb: never) => mockWatchHeadingAsync(cb),
}));

const mockFusedRemove = jest.fn();
let mockFusedCallback: ((s: { heading: number; errorDeg: number }) => void) | null = null;
const mockStartFusedHeading = jest.fn(
  async (
    _cb: (s: { heading: number; errorDeg: number }) => void
  ): Promise<{ remove(): void } | null> => null
);

jest.mock('@/modules/ar/fused-heading', () => ({
  ...jest.requireActual('@/modules/ar/fused-heading'),
  startFusedHeading: (cb: never) => mockStartFusedHeading(cb),
}));

type Sample = { trueHeading: number; magHeading: number; accuracy: number };
const emit = (s: Sample) => mockHeadingCallback?.(s);

beforeEach(() => {
  mockWatchHeadingAsync.mockClear();
  mockRemove.mockClear();
  mockHeadingCallback = null;
  mockFusedRemove.mockClear();
  mockFusedCallback = null;
  mockStartFusedHeading.mockReset();
  mockStartFusedHeading.mockImplementation(async () => null);
});

test('starts no watch while disabled', async () => {
  await renderHook(() => useCompassHeading({ enabled: false }));
  expect(mockWatchHeadingAsync).not.toHaveBeenCalled();
});

test('adopts the first sensor sample and smooths the next', async () => {
  const { result } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(1);

  await act(async () => {
    mockHeadingCallback?.({ trueHeading: 90, magHeading: 80, accuracy: 2 });
  });
  expect(result.current.heading).toBe(90);
  expect(result.current.accuracy).toBe(2);

  await act(async () => {
    mockHeadingCallback?.({ trueHeading: 100, magHeading: 95, accuracy: 2 });
  });
  expect(result.current.heading).toBeCloseTo(93); // 90 + 0.3·10
});

test('falls back to magHeading when trueHeading is unavailable', async () => {
  const { result } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await act(async () => {
    mockHeadingCallback?.({ trueHeading: -1, magHeading: 45, accuracy: 1 });
  });
  expect(result.current.heading).toBe(45);
});

test('removes the subscription on unmount', async () => {
  const { unmount } = await renderHook(() => useCompassHeading({ enabled: true }));
  // RNTL 14 runs unmount cleanup asynchronously: await it.
  await act(async () => {});
  await unmount();
  expect(mockRemove).toHaveBeenCalled();
});

test('drops sub-degree changes so the AR view does not re-render per sample', async () => {
  let renders = 0;
  const { result } = await renderHook(() => {
    renders += 1;
    return useCompassHeading({ enabled: true });
  });
  await act(async () => {});
  await act(async () => {
    mockHeadingCallback?.({ trueHeading: 90, magHeading: 90, accuracy: 3 });
  });
  const rendersAfterFirst = renders;
  await act(async () => {
    // Smoothed: 90 + 0.3 * 2 = 90.6, below the 1 degree threshold.
    mockHeadingCallback?.({ trueHeading: 92, magHeading: 92, accuracy: 3 });
  });
  expect(result.current.heading).toBe(90);
  expect(renders).toBe(rendersAfterFirst);
});

test('unsubscribes and clears the heading when disabled again', async () => {
  const { result, rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) => useCompassHeading({ enabled }),
    { initialProps: { enabled: true } }
  );
  await act(async () => {});
  await act(async () => {
    mockHeadingCallback?.({ trueHeading: 90, magHeading: 90, accuracy: 3 });
  });
  expect(result.current.heading).toBe(90);
  await rerender({ enabled: false });
  expect(mockRemove).toHaveBeenCalled();
  expect(result.current.heading).toBeNull();
  expect(result.current.accuracy).toBeNull();
});

test('prefers the fused provider and skips expo-location', async () => {
  mockStartFusedHeading.mockImplementation(async (cb) => {
    mockFusedCallback = cb;
    return { remove: mockFusedRemove };
  });
  const { result } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await act(async () => {
    mockFusedCallback?.({ heading: 75, errorDeg: 15 });
  });
  expect(result.current.heading).toBe(75);
  expect(result.current.accuracy).toBe(2);
  expect(result.current.source).toBe('fused');
  expect(mockWatchHeadingAsync).not.toHaveBeenCalled();
});

test('falls back to expo-location when the fused provider is unavailable', async () => {
  const { result } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await act(async () => {
    emit({ trueHeading: 30, magHeading: 30, accuracy: 3 });
  });
  expect(result.current.source).toBe('location');
});

test('two hooks share one native watch and both receive samples', async () => {
  const { result } = await renderHook(() => ({
    a: useCompassHeading({ enabled: true }),
    b: useCompassHeading({ enabled: true }),
  }));
  await act(async () => {});
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(1);
  await act(async () => {
    emit({ trueHeading: 90, magHeading: 80, accuracy: 3 });
  });
  expect(result.current.a.heading).toBe(90);
  expect(result.current.b.heading).toBe(90);
});

test('disabling one hook keeps the other running (AR closed during navigation)', async () => {
  const { result, rerender } = await renderHook(
    ({ arOn }: { arOn: boolean }) => ({
      a: useCompassHeading({ enabled: true }),
      b: useCompassHeading({ enabled: arOn }),
    }),
    { initialProps: { arOn: true } }
  );
  await act(async () => {});
  await act(async () => {
    emit({ trueHeading: 90, magHeading: 90, accuracy: 3 });
  });
  await rerender({ arOn: false });
  expect(mockRemove).not.toHaveBeenCalled();
  await act(async () => {
    emit({ trueHeading: 120, magHeading: 120, accuracy: 3 });
  });
  expect(result.current.a.heading).toBeCloseTo(99); // 90 + 0.3 * 30
});

test('last unsubscribe removes the native watch; re-enable starts a new one', async () => {
  const { rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) => useCompassHeading({ enabled }),
    { initialProps: { enabled: true } }
  );
  await act(async () => {});
  await rerender({ enabled: false });
  await act(async () => {});
  expect(mockRemove).toHaveBeenCalledTimes(1);
  await rerender({ enabled: true });
  await act(async () => {});
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(2);
});

test('unsubscribing before the start resolves still removes the watch', async () => {
  let resolve: (v: { remove(): void }) => void = () => {};
  mockWatchHeadingAsync.mockImplementationOnce(
    () => new Promise((r) => (resolve = r)) as never
  );
  const { unmount } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await unmount();
  await act(async () => {
    resolve({ remove: mockRemove });
  });
  expect(mockRemove).toHaveBeenCalledTimes(1);
});

test('re-subscribing while the start is pending never holds two watches', async () => {
  let resolveFirst: (v: { remove(): void }) => void = () => {};
  const firstRemove = jest.fn();
  mockWatchHeadingAsync.mockImplementationOnce(
    () => new Promise((r) => (resolveFirst = r)) as never
  );
  const { rerender } = await renderHook(
    ({ enabled }: { enabled: boolean }) => useCompassHeading({ enabled }),
    { initialProps: { enabled: true } }
  );
  await act(async () => {});
  await rerender({ enabled: false });
  await rerender({ enabled: true });
  await act(async () => {});
  // The second start waits for the first one to be removed.
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(1);
  await act(async () => {
    resolveFirst({ remove: firstRemove });
  });
  expect(firstRemove).toHaveBeenCalledTimes(1);
  expect(mockWatchHeadingAsync).toHaveBeenCalledTimes(2);
});

test('fused start resolving null after the last listener left starts no fallback', async () => {
  let resolveFused: (v: null) => void = () => {};
  mockStartFusedHeading.mockImplementationOnce(() => new Promise((r) => (resolveFused = r)));
  const { unmount } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await unmount();
  await act(async () => {
    resolveFused(null);
  });
  expect(mockWatchHeadingAsync).not.toHaveBeenCalled();
});

test('a fused handle resolving after unsubscribe is removed', async () => {
  let resolveFused: (v: { remove(): void }) => void = () => {};
  mockStartFusedHeading.mockImplementationOnce(() => new Promise((r) => (resolveFused = r)));
  const { unmount } = await renderHook(() => useCompassHeading({ enabled: true }));
  await act(async () => {});
  await unmount();
  await act(async () => {
    resolveFused({ remove: mockFusedRemove });
  });
  expect(mockFusedRemove).toHaveBeenCalledTimes(1);
  expect(mockWatchHeadingAsync).not.toHaveBeenCalled();
});

test('a late subscriber gets the last sample without waiting for a new one', async () => {
  const { result, rerender } = await renderHook(
    ({ bOn }: { bOn: boolean }) => ({
      a: useCompassHeading({ enabled: true }),
      b: useCompassHeading({ enabled: bOn }),
    }),
    { initialProps: { bOn: false } }
  );
  await act(async () => {});
  await act(async () => {
    emit({ trueHeading: 200, magHeading: 200, accuracy: 3 });
  });
  await rerender({ bOn: true });
  expect(result.current.b.heading).toBe(200);
});

test('minChangeDeg suppresses smaller published changes', async () => {
  const { result } = await renderHook(() =>
    useCompassHeading({ enabled: true, minChangeDeg: 3 })
  );
  await act(async () => {});
  await act(async () => {
    emit({ trueHeading: 90, magHeading: 90, accuracy: 3 });
  });
  await act(async () => {
    emit({ trueHeading: 98, magHeading: 98, accuracy: 3 }); // smoothed 92.4
  });
  expect(result.current.heading).toBe(90);
});
