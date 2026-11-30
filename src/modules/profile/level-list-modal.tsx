import { StyleSheet, View } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';

import { LEVELS } from './levels';

export function LevelListModal({
  visible,
  currentLevel,
  lang,
  t,
  onClose,
}: {
  visible: boolean;
  currentLevel: number;
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onClose: () => void;
}) {
  return (
    <ModalShell visible={visible} onClose={onClose}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.levelList.title')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.levelList.close')} />
        </View>

        {LEVELS.map((level, index) => {
          const isCurrent = index + 1 === currentLevel;
          return (
            <View key={level.threshold} style={[styles.row, isCurrent && styles.rowCurrent]}>
              <View style={styles.rowLeft}>
                <ThemedText type="smallBold" style={isCurrent ? { color: Palette.gameDark } : undefined}>
                  {t('profile.level', { level: index + 1 })}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {level.title[lang]}
                </ThemedText>
              </View>
              <View style={styles.rowRight}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('profile.levelList.pointsThreshold', { points: level.threshold })}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: Radii.lg,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radii.sm,
  },
  rowCurrent: { backgroundColor: Surface.sand },
  rowLeft: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
});
