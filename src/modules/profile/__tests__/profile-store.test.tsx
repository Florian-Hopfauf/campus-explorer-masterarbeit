import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

import { applyPoints, ProfileProvider, useProfile } from '@/modules/profile/profile-store';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

beforeEach(() => {
  mockStorage.__resetStore();
});

describe('applyPoints', () => {
  it('adds points to the current total', () => {
    expect(applyPoints(10, 5)).toBe(15);
  });

  it('never goes below zero', () => {
    expect(applyPoints(3, -10)).toBe(0);
  });
});

describe('useProfile', () => {
  it('starts at zero and accumulates points added through addPoints', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.points).toBe(0);

    await act(() => {
      result.current.addPoints(10);
    });

    expect(result.current.points).toBe(10);
  });

  it('throws when used outside a ProfileProvider', async () => {
    await expect(renderHook(() => useProfile())).rejects.toThrow(
      'useProfile must be used within a ProfileProvider'
    );
  });

  it('exposes isHydrated that becomes true after mount', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.isHydrated).toBe(true);
  });

  // --- AsyncStorage persistence tests ---

  it('saves points to AsyncStorage when addPoints is called', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    await act(() => {
      result.current.addPoints(42);
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:profile:points',
      '42'
    );
  });

  it('loads persisted points from AsyncStorage on mount', async () => {
    await AsyncStorage.setItem('campus-explorer:profile:points', '99');
    mockStorage.__resetStore();
    await AsyncStorage.setItem('campus-explorer:profile:points', '99');

    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.points).toBe(99);
  });

  it('falls back to default (0) when stored data is corrupted', async () => {
    await AsyncStorage.setItem('campus-explorer:profile:points', 'not-a-number');

    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.points).toBe(0);
  });

  it('falls back to default (0) when AsyncStorage.getItem throws', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk error'));

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.points).toBe(0);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  // --- Avatar persistence ---

  it('starts with the default preset avatar', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.avatar).toEqual({ type: 'preset', id: 'graduate' });
  });

  it('saves the avatar to AsyncStorage when setAvatar is called', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    await act(() => {
      result.current.setAvatar({ type: 'preset', id: 'owl' });
    });

    expect(result.current.avatar).toEqual({ type: 'preset', id: 'owl' });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:profile:avatar',
      JSON.stringify({ type: 'preset', id: 'owl' })
    );
  });

  it('loads a persisted photo avatar from AsyncStorage on mount', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:profile:avatar',
      JSON.stringify({ type: 'photo', uri: 'file:///avatar.jpg' })
    );
    mockStorage.__resetStore();
    await AsyncStorage.setItem(
      'campus-explorer:profile:avatar',
      JSON.stringify({ type: 'photo', uri: 'file:///avatar.jpg' })
    );

    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.avatar).toEqual({ type: 'photo', uri: 'file:///avatar.jpg' });
  });

  it('falls back to the default avatar when the stored photo file is gone', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:profile:avatar',
      JSON.stringify({ type: 'photo', uri: 'file:///doc/avatar/gone.jpg' })
    );
    (FileSystem.getInfoAsync as jest.Mock).mockResolvedValueOnce({ exists: false });

    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.avatar).toEqual({ type: 'preset', id: 'graduate' });
  });

  it('falls back to the default avatar when stored avatar data is corrupted', async () => {
    await AsyncStorage.setItem('campus-explorer:profile:avatar', 'not-json');

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    expect(result.current.avatar).toEqual({ type: 'preset', id: 'graduate' });
    warnSpy.mockRestore();
  });

  // --- Reset ---

  it('reset() sets points back to zero but keeps the avatar', async () => {
    const { result } = await renderHook(() => useProfile(), {
      wrapper: ProfileProvider,
    });

    await act(() => {
      result.current.addPoints(50);
      result.current.setAvatar({ type: 'preset', id: 'owl' });
    });
    expect(result.current.points).toBe(50);

    await act(() => {
      result.current.reset();
    });

    expect(result.current.points).toBe(0);
    expect(result.current.avatar).toEqual({ type: 'preset', id: 'owl' });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('campus-explorer:profile:points', '0');
  });

  // --- Reward notifications ---

  async function renderProfile() {
    return renderHook(() => useProfile(), { wrapper: ProfileProvider });
  }

  it('raises a level-up notification when a threshold is crossed', async () => {
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(29);
    });
    expect(result.current.levelUpNotification).toBeNull();

    await act(() => {
      result.current.addPoints(1);
    });
    expect(result.current.levelUpNotification).toEqual({ oldPoints: 29, newPoints: 30 });
  });

  it('raises the level-up from zero points too', async () => {
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(30);
    });

    expect(result.current.levelUpNotification).toEqual({ oldPoints: 0, newPoints: 30 });
  });

  it('raises one level-up covering several skipped levels', async () => {
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(10);
    });
    await act(() => {
      result.current.addPoints(150);
    });

    expect(result.current.levelUpNotification).toEqual({ oldPoints: 10, newPoints: 160 });
  });

  it('raises no notification without a level change or unlock', async () => {
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(10);
    });

    expect(result.current.levelUpNotification).toBeNull();
    expect(result.current.cosmeticUnlockNotification).toBeNull();
  });

  it('announces a points-based cosmetic unlock without a level change', async () => {
    await AsyncStorage.setItem('campus-explorer:profile:points', '40');
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(15);
    });

    expect(result.current.levelUpNotification).toBeNull();
    expect(result.current.cosmeticUnlockNotification).toEqual({ itemIds: ['scarf-classic'] });

    await act(() => {
      result.current.dismissCosmeticUnlock();
    });
    expect(result.current.cosmeticUnlockNotification).toBeNull();
  });

  it('reset() clears pending notifications', async () => {
    const { result } = await renderProfile();

    await act(() => {
      result.current.addPoints(55);
    });
    expect(result.current.levelUpNotification).not.toBeNull();

    await act(() => {
      result.current.reset();
    });

    expect(result.current.levelUpNotification).toBeNull();
    expect(result.current.cosmeticUnlockNotification).toBeNull();
  });

  it('keeps addPoints stable across points changes', async () => {
    const { result } = await renderProfile();
    const first = result.current.addPoints;

    await act(() => {
      result.current.addPoints(5);
    });

    expect(result.current.addPoints).toBe(first);
  });

  it('keeps points added before hydration finished', async () => {
    await AsyncStorage.setItem('campus-explorer:profile:points', '99');
    let releasePoints: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      releasePoints = resolve;
    });
    const getItem = AsyncStorage.getItem as jest.Mock;
    const original = getItem.getMockImplementation()!;
    getItem.mockImplementation(async (key: string) => {
      if (key === 'campus-explorer:profile:points') await gate;
      return original(key);
    });

    try {
      const { result } = await renderProfile();
      expect(result.current.isHydrated).toBe(false);

      await act(() => {
        result.current.addPoints(5);
      });
      await act(async () => {
        releasePoints();
      });

      expect(result.current.isHydrated).toBe(true);
      expect(result.current.points).toBe(104);
      expect(AsyncStorage.setItem).toHaveBeenCalledWith('campus-explorer:profile:points', '104');
    } finally {
      getItem.mockImplementation(original);
    }
  });
});
