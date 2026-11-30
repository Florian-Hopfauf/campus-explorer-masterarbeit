import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';
import { rallyes } from '@/data/rallyes';
import {
  cosmeticItems,
  type CosmeticItem,
  type CosmeticSlot,
  type Progress,
} from '@/data/siggi-cosmetics';
import { useAppLanguage } from '@/i18n/use-app-language';
import { isUnlocked, unlockProgress } from './cosmetics';

// Swatch for shirts, emoji for accessories; no item = the "none" tile.
function ItemPreview({ item }: { item?: CosmeticItem }) {
  if (item?.color) {
    return <View style={[styles.preview, { backgroundColor: item.color }]} />;
  }
  return (
    <ThemedText style={styles.previewIcon}>{item ? (item.icon ?? '•') : '∅'}</ThemedText>
  );
}

function lockLabel(
  item: (typeof cosmeticItems)[number],
  progress: Progress,
  t: (k: string, o?: Record<string, unknown>) => string,
  lang: 'de' | 'en'
): string {
  const p = unlockProgress(item, progress);
  switch (item.unlock.kind) {
    case 'figures':
      return t('siggi.wardrobe.lockedFigures', { done: p.done, total: p.total });
    case 'points':
      return t('siggi.wardrobe.lockedPoints', { done: p.done, total: p.total });
    case 'level':
      return t('siggi.wardrobe.lockedLevel', { total: p.total });
    case 'rallye': {
      const unlock = item.unlock;
      const rallye = rallyes.find((r) => r.id === unlock.rallyeId);
      return rallye
        ? t('siggi.wardrobe.lockedRallyeNamed', { title: rallye.title[lang] })
        : t('siggi.wardrobe.lockedRallye');
    }
    default:
      return '';
  }
}

export function CosmeticSlotRow({
  slot,
  progress,
  equippedId,
  onSelect,
}: {
  slot: CosmeticSlot;
  progress: Progress;
  equippedId: string | null;
  onSelect: (itemId: string | null) => void;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const items = cosmeticItems.filter((i) => i.slot === slot);
  const optional = slot !== 'shirt';
  // Tapping a locked tile reveals its unlock condition.
  const [revealedId, setRevealedId] = useState<string | null>(null);

  return (
    <View style={styles.container}>
      <ThemedText type="defaultSemiBold" style={styles.heading}>
        {t(`siggi.wardrobe.slot${slot[0].toUpperCase()}${slot.slice(1)}`)}
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {optional && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('siggi.wardrobe.none')}
            accessibilityState={{ selected: equippedId === null }}
            onPress={() => onSelect(null)}
            style={[styles.tile, equippedId === null && styles.tileSelected]}>
            <ItemPreview />
            <ThemedText type="small">{t('siggi.wardrobe.none')}</ThemedText>
          </Pressable>
        )}
        {items.map((item) => {
          const unlocked = isUnlocked(item, progress);
          const revealed = revealedId === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.name[lang]}
              accessibilityHint={!unlocked ? lockLabel(item, progress, t, lang) : undefined}
              accessibilityState={{ selected: equippedId === item.id }}
              onPress={() => {
                if (unlocked) {
                  onSelect(item.id);
                } else {
                  setRevealedId((prev) => (prev === item.id ? null : item.id));
                }
              }}
              style={[styles.tile, equippedId === item.id && styles.tileSelected]}>
              <View style={styles.previewWrap}>
                <View style={!unlocked && styles.previewLocked}>
                  <ItemPreview item={item} />
                </View>
                {!unlocked && (
                  <View style={styles.lockBadge}>
                    <ThemedText style={styles.lockIcon}>🔒</ThemedText>
                  </View>
                )}
              </View>
              <ThemedText type="small">{item.name[lang]}</ThemedText>
              {!unlocked && revealed && (
                <ThemedText type="small" style={styles.lock}>
                  {lockLabel(item, progress, t, lang)}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.one },
  heading: { paddingHorizontal: Spacing.two },
  row: { gap: Spacing.two, paddingHorizontal: Spacing.two },
  tile: {
    minWidth: 84,
    padding: Spacing.two,
    borderRadius: Radii.md,
    backgroundColor: Surface.sand,
    alignItems: 'center',
    gap: Spacing.one,
  },
  tileSelected: { borderWidth: 2, borderColor: Palette.secondary },
  lock: { textAlign: 'center' },
  previewWrap: { alignItems: 'center', justifyContent: 'center' },
  previewLocked: { opacity: 0.3 }, // dimmed instead of blurred (no expo-blur)
  lockBadge: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockIcon: { fontSize: 16 },
  // Outline keeps a pale shirt visible on the sand tile.
  preview: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Surface.primarySoft,
  },
  previewIcon: { fontSize: 30, lineHeight: 36, textAlign: 'center' },
});
