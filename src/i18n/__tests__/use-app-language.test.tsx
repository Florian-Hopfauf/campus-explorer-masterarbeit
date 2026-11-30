import { act, renderHook } from '@testing-library/react-native';

import i18n from '@/i18n';
import { useAppLanguage } from '@/i18n/use-app-language';

afterEach(async () => {
  await act(async () => {
    await i18n.changeLanguage('en');
  });
});

test('returns the active app language', async () => {
  const { result } = await renderHook(() => useAppLanguage());
  expect(result.current).toBe('en');
});

test('follows a language switch', async () => {
  const { result } = await renderHook(() => useAppLanguage());
  await act(async () => {
    await i18n.changeLanguage('de');
  });
  expect(result.current).toBe('de');
});

test('normalizes regional variants to de/en', async () => {
  const { result } = await renderHook(() => useAppLanguage());
  await act(async () => {
    await i18n.changeLanguage('de-AT');
  });
  expect(result.current).toBe('de');
  await act(async () => {
    await i18n.changeLanguage('fr');
  });
  expect(result.current).toBe('en');
});
