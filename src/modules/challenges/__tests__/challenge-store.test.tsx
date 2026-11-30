import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  ChallengeProvider,
  useChallengeStore,
  withStatus,
} from '@/modules/challenges/challenge-store';

// Mocked via moduleNameMapper (src/test/__mocks__).
const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

beforeEach(() => {
  mockStorage.__resetStore();
});

describe('withStatus', () => {
  it('sets the status for a challenge id without touching others', () => {
    const before = { a: 'active' as const };
    expect(withStatus(before, 'b', 'completed')).toEqual({
      a: 'active',
      b: 'completed',
    });
    expect(before).toEqual({ a: 'active' });
  });
});

describe('useChallengeStore', () => {
  it('defaults unknown challenges to available', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('available');
  });

  it('accept, decline and complete transition the status', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.accept('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('active');

    await act(() => {
      result.current.complete('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('completed');

    await act(() => {
      result.current.decline('find-service');
    });
    expect(result.current.statusFor('find-service')).toBe('declined');
    // Unrelated challenge is untouched.
    expect(result.current.statusFor('find-campus-ar')).toBe('completed');
  });

  it('release resets an active challenge back to available', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.accept('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('active');

    await act(() => {
      result.current.release('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('available');
  });

  it('acceptTimed activates the challenge and records a start time', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();

    await act(() => {
      result.current.acceptTimed('find-campus-ar');
    });

    expect(result.current.statusFor('find-campus-ar')).toBe('active');
    expect(result.current.startedAtFor('find-campus-ar')).toEqual(expect.any(Number));
  });

  it('accept clears a stale timer entry from a previous timed attempt', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.acceptTimed('find-campus-ar');
    });
    expect(result.current.startedAtFor('find-campus-ar')).toEqual(expect.any(Number));

    await act(() => {
      result.current.decline('find-campus-ar');
    });
    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();

    await act(() => {
      result.current.accept('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('active');
    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();
  });

  it('release clears the timer entry alongside the status', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.acceptTimed('find-campus-ar');
    });
    await act(() => {
      result.current.release('find-campus-ar');
    });

    expect(result.current.statusFor('find-campus-ar')).toBe('available');
    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();
  });

  it('saves timer starts to AsyncStorage on acceptTimed', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.acceptTimed('find-campus-ar');
    });

    const startedAt = result.current.startedAtFor('find-campus-ar');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:timerStarts',
      JSON.stringify({ 'find-campus-ar': startedAt })
    );
  });

  it('loads a persisted timer start from AsyncStorage on mount', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:challenges:timerStarts',
      JSON.stringify({ 'find-campus-ar': 12345 })
    );

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.startedAtFor('find-campus-ar')).toBe(12345);
  });

  it('falls back to no timer starts when stored timer data is corrupted', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:challenges:timerStarts',
      'this-is-not-json!!'
    );
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();
    warnSpy.mockRestore();
  });

  it('release does not touch a completed or declined challenge', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.complete('find-campus-ar');
    });
    await act(() => {
      result.current.release('find-campus-ar');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('completed');

    await act(() => {
      result.current.decline('find-service');
    });
    await act(() => {
      result.current.release('find-service');
    });
    expect(result.current.statusFor('find-service')).toBe('declined');
  });

  it('throws when used outside a ChallengeProvider', async () => {
    await expect(renderHook(() => useChallengeStore())).rejects.toThrow(
      'useChallengeStore must be used within a ChallengeProvider'
    );
  });

  it('exposes isHydrated that becomes true after mount', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.isHydrated).toBe(true);
  });

  it('saves statuses to AsyncStorage on accept', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.accept('find-campus-ar');
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:statuses',
      JSON.stringify({ 'find-mensa': 'completed', 'find-library': 'completed', 'find-campus-ar': 'active' })
    );
  });

  it('saves statuses to AsyncStorage on decline', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.decline('find-service');
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:statuses',
      JSON.stringify({ 'find-mensa': 'completed', 'find-library': 'completed', 'find-service': 'declined' })
    );
  });

  it('saves statuses to AsyncStorage on complete', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.complete('find-campus-ar');
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:statuses',
      JSON.stringify({ 'find-mensa': 'completed', 'find-library': 'completed', 'find-campus-ar': 'completed' })
    );
  });

  it('loads persisted statuses from AsyncStorage on mount', async () => {
    const stored = JSON.stringify({
      'find-campus-ar': 'completed',
      'find-service': 'declined',
    });
    await AsyncStorage.setItem('campus-explorer:challenges:statuses', stored);

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.statusFor('find-campus-ar')).toBe('completed');
    expect(result.current.statusFor('find-service')).toBe('declined');
    expect(result.current.statusFor('unknown')).toBe('available');
  });

  it('falls back to default ({}) when stored data is corrupted JSON', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:challenges:statuses',
      'this-is-not-json!!'
    );

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.statusFor('any')).toBe('available');

    warnSpy.mockRestore();
  });

  it('falls back to default when stored data has invalid status values', async () => {
    await AsyncStorage.setItem(
      'campus-explorer:challenges:statuses',
      JSON.stringify({ 'find-campus-ar': 'invalid-status' })
    );

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.statusFor('find-campus-ar')).toBe('available');
  });

  it('falls back to default when AsyncStorage.getItem throws', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk error'));

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    expect(result.current.statusFor('any')).toBe('available');
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });

  it('reset() restores the default statuses and clears timer starts', async () => {
    const { result } = await renderHook(() => useChallengeStore(), {
      wrapper: ChallengeProvider,
    });

    await act(() => {
      result.current.acceptTimed('find-campus-ar');
      result.current.complete('find-service');
    });
    expect(result.current.statusFor('find-campus-ar')).toBe('active');
    expect(result.current.statusFor('find-service')).toBe('completed');

    await act(() => {
      result.current.reset();
    });

    expect(result.current.statusFor('find-campus-ar')).toBe('available');
    expect(result.current.statusFor('find-service')).toBe('available');
    // DEFAULT_STATUSES, not {}: these two stay completed out of the box.
    expect(result.current.statusFor('find-mensa')).toBe('completed');
    expect(result.current.statusFor('find-library')).toBe('completed');
    expect(result.current.startedAtFor('find-campus-ar')).toBeUndefined();

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:statuses',
      JSON.stringify({ 'find-mensa': 'completed', 'find-library': 'completed' })
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'campus-explorer:challenges:timerStarts',
      JSON.stringify({})
    );
  });
});
