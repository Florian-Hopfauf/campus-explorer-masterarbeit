import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import de from './locales/de.json';
import en from './locales/en.json';

// Device locale at boot; a stored manual override wins once loaded.
const deviceLanguage = getLocales()[0]?.languageCode;

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, de: { translation: de } },
  lng: deviceLanguage === 'de' ? 'de' : 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;

const LANGUAGE_STORAGE_KEY = 'campus-explorer:i18n:language';

export type AppLanguage = 'de' | 'en';

export async function loadStoredLanguage(): Promise<AppLanguage | null> {
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'de' || stored === 'en' ? stored : null;
  } catch {
    return null;
  }
}

export function setLanguage(lang: AppLanguage): void {
  i18n.changeLanguage(lang);
  AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang).catch((error) => {
    console.warn('[i18n] Failed to persist language:', error);
  });
}
