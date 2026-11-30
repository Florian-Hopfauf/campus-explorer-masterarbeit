import { StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';

import { badgeProgress, type Badge, type BadgeState } from './badges';

// Earned badges get a calm view; the celebration belongs to the moment of earning.
export function BadgeDetailModal({
  badge,
  state,
  lang,
  t,
  onClose,
}: {
  badge: Badge | null;
  state: BadgeState;
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onClose: () => void;
}) {
  if (!badge) return null;

  const progress = badgeProgress(badge.id, state);

  return (
    <ModalShell visible onClose={onClose}>
      <GameCard style={styles.card}>
        <ModalCloseButton
          style={styles.closeButton}
          onPress={onClose}
          accessibilityLabel={t('profile.badgeDetail.close')}
        />
        <View style={[styles.medal, badge.earned ? styles.medalEarned : styles.medalLocked]}>
          <Text style={styles.icon}>{badge.icon}</Text>
        </View>
        <ThemedText type="defaultSemiBold" style={styles.title}>
          {badge.title[lang]}
        </ThemedText>
        {badge.earned ? (
          <>
            <ThemedText type="small" themeColor="textSecondary" style={styles.description}>
              {badge.description[lang]}
            </ThemedText>
            <ThemedText type="smallBold" style={[styles.progressText, styles.earnedText]}>
              {t('profile.badgeEarned')}
            </ThemedText>
          </>
        ) : (
          <>
            <ThemedText type="small" themeColor="textSecondary" style={styles.description}>
              {progress.requirementText[lang]}
            </ThemedText>
            <ThemedText type="smallBold" style={styles.progressText}>
              {t('profile.badgeDetail.progress', { done: progress.done, total: progress.total })}
            </ThemedText>
          </>
        )}
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 320,
    borderRadius: Radii.lg,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    zIndex: 1,
  },
  medal: {
    width: 72,
    height: 72,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    marginBottom: Spacing.one,
  },
  medalEarned: {
    backgroundColor: Surface.sand,
    borderColor: Palette.accent,
  },
  medalLocked: {
    backgroundColor: UniCorporate.lightGray,
    borderColor: UniCorporate.lightGray,
  },
  icon: { fontSize: 32 },
  title: { textAlign: 'center' },
  description: { textAlign: 'center' },
  progressText: { marginTop: Spacing.one },
  earnedText: { color: Palette.success },
});
