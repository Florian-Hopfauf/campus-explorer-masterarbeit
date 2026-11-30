import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ModalCloseButton } from '@/components/game/modal-close-button';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';

import type { Badge } from './badges';

// Selection is handed back to the caller: a Modal inside a Modal is unreliable
// on Android.
export function BadgeGalleryModal({
  visible,
  badges,
  lang,
  t,
  onSelect,
  onClose,
}: {
  visible: boolean;
  badges: Badge[];
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onSelect: (badge: Badge) => void;
  onClose: () => void;
}) {
  if (!visible) return null;

  return (
    <ModalShell visible onClose={onClose} contentStyle={styles.cardWrap}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('profile.badgeGallery.title')}</ThemedText>
          <ModalCloseButton onPress={onClose} accessibilityLabel={t('profile.badgeGallery.close')} />
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {badges.map((badge) => (
            <Pressable
              key={badge.id}
              onPress={() => onSelect(badge)}
              accessibilityRole="button"
              accessibilityLabel={`${badge.title[lang]}, ${t(
                badge.earned ? 'profile.badgeEarned' : 'profile.badgeLocked'
              )}`}
              style={styles.tile}>
              <View
                style={[styles.medal, badge.earned ? styles.medalEarned : styles.medalLocked]}>
                <Text style={[styles.icon, !badge.earned && styles.iconLocked]}>
                  {badge.icon}
                </Text>
              </View>
              <ThemedText type="small" numberOfLines={2} style={styles.tileLabel}>
                {badge.title[lang]}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {t(badge.earned ? 'profile.badgeEarned' : 'profile.badgeLocked')}
              </ThemedText>
            </Pressable>
          ))}
        </ScrollView>
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    width: '100%',
    maxWidth: 360,
    // The grid scrolls inside the card.
    maxHeight: '80%',
  },
  card: {
    borderRadius: Radii.lg,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  tile: {
    width: 88,
    alignItems: 'center',
    gap: Spacing.half,
  },
  medal: {
    width: 56,
    height: 56,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  medalEarned: {
    backgroundColor: Surface.sand,
    borderColor: Palette.accent,
  },
  medalLocked: {
    backgroundColor: UniCorporate.lightGray,
    borderColor: UniCorporate.lightGray,
  },
  icon: { fontSize: 26 },
  iconLocked: { opacity: 0.45 },
  tileLabel: { textAlign: 'center' },
});
