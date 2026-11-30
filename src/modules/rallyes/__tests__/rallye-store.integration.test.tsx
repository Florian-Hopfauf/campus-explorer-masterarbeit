import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ReactNode } from 'react';

import { ChallengeProvider, useChallengeStore } from '../../challenges/challenge-store';
import { RallyeProvider, useRallyeStore } from '../rallye-store';

// The unit suite's mocked challenge store hides stale closures over
// statusFor/release, so these tests run both real providers.

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

jest.mock('../../profile/profile-store', () => ({
  useProfile: () => ({ addPoints: jest.fn() }),
}));

const Providers = ({ children }: { children: ReactNode }) => (
  <ChallengeProvider>
    <RallyeProvider>{children}</RallyeProvider>
  </ChallengeProvider>
);

const renderStores = async () => {
  const hook = await renderHook(
    () => ({ rallye: useRallyeStore(), challenges: useChallengeStore() }),
    { wrapper: Providers }
  );
  // Let both providers finish hydrating from AsyncStorage.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return hook;
};

beforeEach(() => {
  mockStorage.__resetStore();
});

describe('RallyeProvider with the real ChallengeProvider', () => {
  it('releases the auto-accepted challenge when the rallye is abandoned', async () => {
    const { result } = await renderStores();

    await act(() => result.current.rallye.startRallye('campus-tour'));
    expect(result.current.challenges.statusFor('find-campus-ar')).toBe('active');

    await act(() => result.current.rallye.abandonRallye());

    expect(result.current.rallye.activeRallyeId).toBeNull();
    expect(result.current.challenges.statusFor('find-campus-ar')).toBe('available');
  });

  it("releases the previous rallye's challenge when switching rallyes", async () => {
    const { result } = await renderStores();

    await act(() => result.current.rallye.startRallye('siegen-city-culture'));
    expect(result.current.challenges.statusFor('find-nikolaikirche')).toBe('active');

    await act(() => result.current.rallye.startRallye('campus-tour'));

    expect(result.current.challenges.statusFor('find-nikolaikirche')).toBe('available');
    expect(result.current.challenges.statusFor('find-campus-ar')).toBe('active');
  });

  it("locks the running rallye's later steps until the current one is done", async () => {
    const { result } = await renderStores();
    // No rallye running: nothing is held back.
    expect(result.current.rallye.isChallengeLocked('find-unteres-schloss')).toBe(false);

    await act(() => result.current.rallye.startRallye('campus-tour'));

    expect(result.current.rallye.isChallengeLocked('find-campus-ar')).toBe(false);
    expect(result.current.rallye.isChallengeLocked('find-unteres-schloss')).toBe(true);
    expect(result.current.rallye.isChallengeLocked('knowledge-pb-faculty')).toBe(true);
    // Not part of the campus tour, so it stays a free challenge.
    expect(result.current.rallye.isChallengeLocked('knowledge-uni-founding')).toBe(false);

    await act(() => result.current.challenges.complete('find-campus-ar'));

    expect(result.current.rallye.isChallengeLocked('find-unteres-schloss')).toBe(false);
    expect(result.current.rallye.isChallengeLocked('find-service')).toBe(true);
  });
});
