import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, UniCorporate } from '@/constants/theme';
import type { SiggiFigure } from '@/data/siggi-figures';

import { SiggiModel } from '../appearance/siggi-model';

// Replaces the grid while open, so only one GL canvas is alive.
const STAGE_WIDTH = 240;
const STAGE_HEIGHT = 300;

export function SiggiCollectionDetail({
  figure,
  lang,
  t,
  onBack,
}: {
  figure: SiggiFigure;
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onBack: () => void;
}) {
  const [glFailed, setGlFailed] = useState(false);
  const name = figure.name[lang];

  return (
    <View style={styles.container} testID="siggi-collection-detail">
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={t('siggi.collection.back')}
        hitSlop={Spacing.two}
        style={styles.back}>
        <Ionicons name="chevron-back" size={20} color={UniCorporate.grayBlue} />
        <ThemedText type="small" themeColor="textSecondary">
          {t('siggi.collection.back')}
        </ThemedText>
      </Pressable>
      <View style={styles.stage}>
        {glFailed ? (
          <Text style={styles.fallback}>🎓</Text>
        ) : (
          <SiggiModel
            equipped={figure.equipped}
            interactive={false}
            cameraFov={40}
            accessibilityLabel={name}
            onGlError={() => setGlFailed(true)}
          />
        )}
      </View>
      <ThemedText type="subtitle" style={styles.name}>
        {name}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  stage: {
    width: STAGE_WIDTH,
    height: STAGE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    fontSize: 96,
  },
  name: {
    textAlign: 'center',
  },
});
