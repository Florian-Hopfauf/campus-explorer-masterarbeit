import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { PRE_COLLECTED_FIGURE_IDS } from '@/data/siggi-figures';
import { FigureProvider, useFigureStore } from '@/modules/siggi/figure-store';

const SEED = [...PRE_COLLECTED_FIGURE_IDS];

const STORAGE_KEY = 'campus-explorer:siggi:collectedFigures';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

beforeEach(() => {
  mockStorage.__resetStore();
});

async function renderStore() {
  const utils = await renderHook(() => useFigureStore(), { wrapper: FigureProvider });
  await waitFor(() => expect(utils.result.current.isHydrated).toBe(true));
  return utils;
}

describe('figure-store', () => {
  it('starts with the seeded figures', async () => {
    const { result } = await renderStore();
    expect(result.current.collectedFigureIds).toEqual(SEED);
    expect(result.current.collectedCount).toBe(SEED.length);
    expect(result.current.isCollected('siggi-schlosshof')).toBe(false);
    expect(result.current.isCollected(SEED[0])).toBe(true);
  });

  it('keeps the seed collected even when storage says otherwise', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    const { result } = await renderStore();
    expect(result.current.collectedFigureIds).toEqual(SEED);
  });

  it('collects a figure and persists it', async () => {
    const { result } = await renderStore();
    await act(() => result.current.collect('siggi-schlosshof'));
    expect(result.current.isCollected('siggi-schlosshof')).toBe(true);
    expect(result.current.collectedCount).toBe(SEED.length + 1);
    await waitFor(() =>
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(
        STORAGE_KEY,
        JSON.stringify([...SEED, 'siggi-schlosshof'])
      )
    );
  });

  it('collect is idempotent', async () => {
    const { result } = await renderStore();
    await act(() => result.current.collect('siggi-schlosshof'));
    await act(() => result.current.collect('siggi-schlosshof'));
    expect(result.current.collectedCount).toBe(SEED.length + 1);
  });

  it('hydrates stored ids and drops unknown ones', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(['siggi-us-d', 'removed-figure'])
    );
    const { result } = await renderHook(() => useFigureStore(), {
      wrapper: FigureProvider,
    });
    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    expect(result.current.collectedFigureIds).toEqual([...SEED, 'siggi-us-d']);
  });

  it('survives corrupted storage', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{not json');
    const { result } = await renderHook(() => useFigureStore(), {
      wrapper: FigureProvider,
    });
    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    expect(result.current.collectedFigureIds).toEqual(SEED);
  });

  it('reset() drops everything but the seeded figures', async () => {
    const { result } = await renderStore();
    await act(() => result.current.collect('siggi-schlosshof'));
    expect(result.current.collectedCount).toBe(SEED.length + 1);

    await act(() => result.current.reset());

    expect(result.current.collectedFigureIds).toEqual(SEED);
    expect(result.current.collectedCount).toBe(SEED.length);
    await waitFor(() =>
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, JSON.stringify(SEED))
    );
  });

  it('keeps a figure collected before hydration finished', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify([...SEED, 'siggi-campus-eck']));
    // Hold the read back so the collect lands first.
    const getItem = AsyncStorage.getItem as jest.Mock;
    const original = getItem.getMockImplementation()!;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    getItem.mockImplementation(async (key: string) => {
      if (key === STORAGE_KEY) await gate;
      return original(key);
    });
    try {
      const { result } = await renderHook(() => useFigureStore(), { wrapper: FigureProvider });
      expect(result.current.isHydrated).toBe(false);
      await act(() => result.current.collect('siggi-schlosshof'));
      await act(async () => release());
      await waitFor(() => expect(result.current.isHydrated).toBe(true));
      expect(result.current.isCollected('siggi-schlosshof')).toBe(true);
      expect(result.current.isCollected('siggi-campus-eck')).toBe(true);
      expect(result.current.collectedCount).toBe(SEED.length + 2);
    } finally {
      getItem.mockImplementation(original);
    }
  });

  it('throws outside the provider', async () => {
    let error: Error | null = null;
    try {
      await renderHook(() => useFigureStore());
    } catch (e) {
      error = e as Error;
    }
    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe('useFigureStore must be used within a FigureProvider');
  });
});
