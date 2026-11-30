import { setUpTests } from 'react-native-reanimated';

import '@/i18n';

// Needs the worklets resolver from package.json "resolver".
setUpTests();

// Fixed 'en' device locale for deterministic i18n.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

// Native module stubs below; individual tests override them where needed.
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file://composed.jpg'),
}));

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async () => []),
  deleteAsync: jest.fn(async () => {}),
}));

// The native inset measurement never fires under jest-expo.
jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});
