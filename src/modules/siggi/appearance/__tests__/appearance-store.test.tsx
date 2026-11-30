import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ProfileProvider, useProfile } from '@/modules/profile/profile-store';
import { FigureProvider } from '@/modules/siggi/figure-store';
import { RallyeProvider } from '@/modules/rallyes/rallye-store';
import { ChallengeProvider } from '@/modules/challenges/challenge-store';
import { AppearanceProvider, useAppearance } from '../appearance-store';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ProfileProvider>
    <ChallengeProvider>
      <FigureProvider>
        <RallyeProvider>
          <AppearanceProvider>{children}</AppearanceProvider>
        </RallyeProvider>
      </FigureProvider>
    </ChallengeProvider>
  </ProfileProvider>
);

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('starts with slot defaults after hydration', async () => {
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  expect(result.current.equippedId('shirt')).toBe('shirt-plain');
  expect(result.current.equippedId('hat')).toBeNull();
});

it('equips an item and persists it', async () => {
  // horns-ram requires level 4 (>= 150 points).
  await AsyncStorage.setItem('campus-explorer:profile:points', '150');
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await act(async () => result.current.equip('horns', 'horns-ram'));
  expect(result.current.equippedId('horns')).toBe('horns-ram');
  await waitFor(async () =>
    expect(await AsyncStorage.getItem('campus-explorer:siggi:appearance:v2')).toContain('horns-ram')
  );
});

it('drops an equipped item live when a progress reset locks it again', async () => {
  await AsyncStorage.setItem('campus-explorer:profile:points', '150');
  const { result } = await renderHook(
    () => ({ appearance: useAppearance(), profile: useProfile() }),
    { wrapper }
  );
  await waitFor(() => expect(result.current.appearance.isHydrated).toBe(true));
  await act(async () => result.current.appearance.equip('horns', 'horns-ram'));
  expect(result.current.appearance.equippedId('horns')).toBe('horns-ram');
  await act(async () => result.current.profile.reset());
  expect(result.current.appearance.equippedId('horns')).toBeNull();
  expect(result.current.appearance.equipped.horns).toBeNull();
});

it('keeps an equip made before hydration finished', async () => {
  await AsyncStorage.setItem(
    'campus-explorer:siggi:appearance:v2',
    JSON.stringify({ hat: null, glasses: null, horns: null, hair: 'hair-default', shirt: 'shirt-plain' })
  );
  // Hold the appearance read back until the test releases it.
  const getItem = AsyncStorage.getItem as jest.Mock;
  const original = getItem.getMockImplementation()!;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  getItem.mockImplementation(async (key: string) => {
    if (key === 'campus-explorer:siggi:appearance:v2') await gate;
    return original(key);
  });
  try {
    const { result } = await renderHook(() => useAppearance(), { wrapper });
    expect(result.current.isHydrated).toBe(false);
    // Before hydration: pick "no hair" (always allowed).
    await act(async () => result.current.equip('hair', null));
    await act(async () => release());
    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    expect(result.current.equippedId('hair')).toBeNull();
  } finally {
    getItem.mockImplementation(original);
  }
});

it('sanitizes a locked stored item back to the default on hydration', async () => {
  // shirt-siggi requires 200 points; with 0 points it is locked.
  await AsyncStorage.setItem(
    'campus-explorer:siggi:appearance:v2',
    JSON.stringify({ hat: null, glasses: null, shirt: 'shirt-siggi' })
  );
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  expect(result.current.equippedId('shirt')).toBe('shirt-plain');
});

it('keeps a genuinely-unlocked stored item equipped once the profile store has hydrated its real points', async () => {
  // horns-ram requires level 4 (>= 150 points). Guards against sanitizing
  // with the pre-hydration (points: 0) progress.
  await AsyncStorage.setItem('campus-explorer:profile:points', '150');
  await AsyncStorage.setItem(
    'campus-explorer:siggi:appearance:v2',
    JSON.stringify({ hat: null, glasses: null, horns: 'horns-ram', shirt: 'shirt-plain' })
  );
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  expect(result.current.progress.level).toBe(4);
  expect(result.current.equippedId('horns')).toBe('horns-ram');
});

it('unlock-all counts every item as unlocked, persists, and survives hydration', async () => {
  await AsyncStorage.setItem(
    'campus-explorer:siggi:appearance:v2',
    JSON.stringify({ hat: null, glasses: null, horns: 'horns-ram', shirt: 'shirt-plain' })
  );
  await AsyncStorage.setItem('campus-explorer:siggi:appearance:unlock-all', 'true');
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  // 0 points: horns-ram would be locked without the flag.
  expect(result.current.unlockAll).toBe(true);
  expect(result.current.equippedId('horns')).toBe('horns-ram');
  await act(async () => result.current.setUnlockAll(false));
  expect(result.current.equippedId('horns')).toBeNull();
  await waitFor(async () =>
    expect(await AsyncStorage.getItem('campus-explorer:siggi:appearance:unlock-all')).toBe('false')
  );
});

it('resetEquipped restores the default look but keeps the unlock-all flag', async () => {
  const { result } = await renderHook(() => useAppearance(), { wrapper });
  await waitFor(() => expect(result.current.isHydrated).toBe(true));
  await act(async () => result.current.setUnlockAll(true));
  await act(async () => result.current.equip('horns', 'horns-ram'));
  await act(async () => result.current.equip('shirt', 'shirt-uni'));
  expect(result.current.equippedId('shirt')).toBe('shirt-uni');
  await act(async () => result.current.resetEquipped());
  expect(result.current.equippedId('horns')).toBeNull();
  expect(result.current.equippedId('shirt')).toBe('shirt-plain');
  expect(result.current.unlockAll).toBe(true);
});
