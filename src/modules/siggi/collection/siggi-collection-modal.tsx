import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ModalShell } from '@/components/game/modal-shell';
import { ThemedText } from '@/components/themed-text';
import { Radii, Spacing, UniCorporate } from '@/constants/theme';
import type { SiggiFigure } from '@/data/siggi-figures';

import { SiggiCollectionDetail } from './siggi-collection-detail';
import { SiggiCollectionGrid } from './siggi-collection-grid';

// The detail view swaps in for the grid (not stacked) to keep one GL canvas.
export function SiggiCollectionModal({
  visible,
  figures,
  collectedIds,
  lang,
  t,
  onClose,
  initialFigureId = null,
}: {
  visible: boolean;
  figures: readonly SiggiFigure[];
  collectedIds: readonly string[];
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  onClose: () => void;
  // Read on mount only; callers mount the modal per opening.
  initialFigureId?: string | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialFigureId);

  if (!visible) return null;

  const selected =
    figures.find((f) => f.id === selectedId && collectedIds.includes(f.id)) ?? null;
  const handleClose = () => {
    setSelectedId(null);
    onClose();
  };

  const done = collectedIds.length;
  const total = figures.length;

  return (
    <ModalShell visible onClose={handleClose} contentStyle={styles.cardWrap}>
      <GameCard style={styles.card}>
        <View style={styles.header}>
          <ThemedText type="defaultSemiBold">{t('siggi.collection.title')}</ThemedText>
          <Pressable
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel={t('siggi.collection.close')}
            hitSlop={Spacing.two}>
            <Ionicons name="close" size={24} color={UniCorporate.grayBlue} />
          </Pressable>
        </View>
        {selected ? (
          <SiggiCollectionDetail
            figure={selected}
            lang={lang}
            t={t}
            onBack={() => setSelectedId(null)}
          />
        ) : (
          <>
        <ThemedText type="small" themeColor="textSecondary">
          {t('siggi.collection.progress', { done, total })}
        </ThemedText>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <SiggiCollectionGrid
            figures={figures}
            collectedIds={collectedIds}
            lang={lang}
            t={t}
            onSelectFigure={(figure) => setSelectedId(figure.id)}
          />
          {/* Unreachable while the demo seed exists. */}
          {done === 0 && (
            <ThemedText type="small" themeColor="textSecondary" style={styles.emptyHint}>
              {t('siggi.collection.empty')}
            </ThemedText>
          )}
        </ScrollView>
          </>
        )}
      </GameCard>
    </ModalShell>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '85%',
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
  },
  scrollContent: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  emptyHint: {
    textAlign: 'center',
  },
});
