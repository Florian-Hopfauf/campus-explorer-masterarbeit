import i18n, { loadStoredLanguage } from '@/i18n';
import { Nunito_800ExtraBold, useFonts } from '@expo-google-fonts/nunito';
import { DefaultTheme, ThemeProvider } from 'expo-router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { LogBox } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppearanceProvider } from '@/modules/siggi/appearance/appearance-store';
import { PhotoProvider } from '@/modules/ar/photo-store';
import { ChatProvider } from '@/modules/chatbot/chat-store';
import { ChallengeProvider } from '@/modules/challenges/challenge-store';
import { GlobalLevelUpOverlay } from '@/components/game/level-up-overlay';
import { FigureProvider } from '@/modules/siggi/figure-store';
import { ProfileProvider } from '@/modules/profile/profile-store';
import { RallyeProvider } from '@/modules/rallyes/rallye-store';
import { FieldLogObserver } from '@/modules/fieldlog/field-log-observer';
import { installFieldLogTaps } from '@/modules/fieldlog/field-log-taps';
import { View, StyleSheet } from 'react-native';
import { Surface } from '@/constants/theme';

// No-op unless the field test is configured. Installed first so start-up errors count.
installFieldLogTaps();

// Benign 3D-stack noise: GLTFLoader can't decode embedded textures in RN (Siggi
// uses flat colors), and expo-three plus R3F each pull in three.
LogBox.ignoreLogs([
  /THREE\.GLTFLoader: Couldn't load texture/,
  /Multiple instances of Three\.js being imported/,
]);

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Nunito_800ExtraBold });

  // Apply the stored language before the splash hides, so it never flashes.
  const [languageLoaded, setLanguageLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadStoredLanguage();
      if (!cancelled && stored) {
        i18n.changeLanguage(stored);
      }
      if (!cancelled) {
        setLanguageLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ready = fontsLoaded && languageLoaded;
  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <SafeAreaProvider>
      {/* Light only: app.json pins userInterfaceStyle to "light". */}
      <ThemeProvider value={DefaultTheme}>
        <ProfileProvider>
          <ChallengeProvider>
            <FigureProvider>
              <RallyeProvider>
                <AppearanceProvider>
                <ChatProvider>
                <PhotoProvider>
                {/* Pushed screens keep the header back arrow (iOS has no system back). */}
                <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                  <Stack
                    screenOptions={{
                      headerShown: true,
                      headerStyle: { backgroundColor: Surface.cream },
                      headerTitleStyle: { fontFamily: 'Nunito_800ExtraBold' },
                      headerShadowVisible: false,
                    }}>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  </Stack>
                  <GlobalLevelUpOverlay />
                  <FieldLogObserver />
                </View>
                </PhotoProvider>
              </ChatProvider>
                </AppearanceProvider>
            </RallyeProvider>
            </FigureProvider>
          </ChallengeProvider>
        </ProfileProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
