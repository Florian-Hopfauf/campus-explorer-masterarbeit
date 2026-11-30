import AsyncStorage from '@react-native-async-storage/async-storage';

import de from '@/i18n/locales/de.json';
import en from '@/i18n/locales/en.json';
import i18n, { loadStoredLanguage, setLanguage } from '@/i18n';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'object' && value !== null
      ? flattenKeys(value as Record<string, unknown>, path)
      : [path];
  });
}

test('German and English resources provide identical keys', () => {
  expect(flattenKeys(de).sort()).toEqual(flattenKeys(en).sort());
});

test('English is the default language', () => {
  // setup.ts mocks the device locale as 'en'
  expect(i18n.language).toBe('en');
  expect(i18n.t('map.title')).toBe('Map');
});

describe('language override', () => {
  beforeEach(() => {
    mockStorage.__resetStore();
  });

  it('has no stored override by default', async () => {
    expect(await loadStoredLanguage()).toBeNull();
  });

  it('setLanguage switches i18n immediately and persists the choice', async () => {
    setLanguage('de');

    expect(i18n.language).toBe('de');
    // The AsyncStorage write is fire-and-forget; flush microtasks before reading it back.
    await Promise.resolve();
    expect(await loadStoredLanguage()).toBe('de');

    // Reset for other tests relying on the 'en' default.
    setLanguage('en');
    await Promise.resolve();
  });

  it('ignores a corrupted stored value', async () => {
    await AsyncStorage.setItem('campus-explorer:i18n:language', 'fr');
    expect(await loadStoredLanguage()).toBeNull();
  });
});
