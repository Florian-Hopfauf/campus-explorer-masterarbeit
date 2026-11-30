// Expo embeds the dev app's bundle with __DEV__=false, so the debug build
// sets EXPO_PUBLIC_DEV_BUILD instead (plugins/with-dev-variant.js).
export const DEV_BUILD = __DEV__ || process.env.EXPO_PUBLIC_DEV_BUILD === '1';
