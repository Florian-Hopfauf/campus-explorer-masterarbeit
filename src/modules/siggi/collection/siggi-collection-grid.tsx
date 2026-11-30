import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import type { SiggiFigure } from '@/data/siggi-figures';

import { cellRect, gridSize } from './collection-layout';
import { SiggiCollectionCanvas } from './siggi-collection-canvas';

// 3D canvas with an RN tile overlay, shared by the profile row and the modal.
export function SiggiCollectionGrid({
  figures,
  collectedIds,
  lang,
  t,
  columns,
  onSelectFigure,
}: {
  figures: readonly SiggiFigure[];
  collectedIds: readonly string[];
  lang: 'de' | 'en';
  t: (key: string, options?: Record<string, unknown>) => string;
  /** Omitted: the modal's default grid. `figures.length`: a single row. */
  columns?: number;
  /** Makes caught tiles buttons; uncaught ones stay inert. */
  onSelectFigure?: (figure: SiggiFigure) => void;
}) {
  const [glFailed, setGlFailed] = useState(false);

  const size = gridSize(figures.length, columns);

  return (
    <View style={[styles.grid, { width: size.widthPx, height: size.heightPx }]}>
      {glFailed ? (
        <CollectionPlaceholderGrid
          figures={figures}
          collectedIds={collectedIds}
          columns={columns}
        />
      ) : (
        <SiggiCollectionCanvas
          figures={figures}
          collectedIds={collectedIds}
          columns={columns}
          onGlError={() => setGlFailed(true)}
        />
      )}
      {figures.map((figure, index) => {
        const rect = cellRect(index, figures.length, columns);
        const collected = collectedIds.includes(figure.id);
        const name = collected ? figure.name[lang] : t('siggi.collection.unknownName');
        const stateText = t(collected ? 'siggi.collection.caught' : 'siggi.collection.missing');
        const openable = collected && onSelectFigure !== undefined;
        const Tile = openable ? Pressable : View;
        return (
          <Tile
            key={figure.id}
            accessible
            {...(openable
              ? { accessibilityRole: 'button' as const,
                  accessibilityHint: t('siggi.collection.openHint'),
                  onPress: () => onSelectFigure(figure) }
              : null)}
            // Uncaught: state only, "???" read aloud is noise.
            accessibilityLabel={collected ? `${name}, ${stateText}` : stateText}
            testID={`siggi-collection-tile-${figure.id}`}
            style={[styles.tile, rect]}>
            <View style={styles.tileLabel}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {name}
              </ThemedText>
            </View>
          </Tile>
        );
      })}
    </View>
  );
}

// Shown if GL fails.
function CollectionPlaceholderGrid({
  figures,
  collectedIds,
  columns,
}: {
  figures: readonly SiggiFigure[];
  collectedIds: readonly string[];
  columns?: number;
}) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {figures.map((figure, index) => {
        const rect = cellRect(index, figures.length, columns);
        const collected = collectedIds.includes(figure.id);
        return (
          <View key={figure.id} style={[styles.placeholderCell, rect]}>
            <View
              style={[
                styles.placeholderMedal,
                collected ? styles.placeholderCaught : styles.placeholderMissing,
              ]}>
              <ThemedText type="title" style={styles.placeholderLetter}>
                S
              </ThemedText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    alignSelf: 'center',
  },
  tile: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: Spacing.two,
  },
  tileLabel: {
    alignItems: 'center',
  },
  placeholderCell: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderMedal: {
    width: 64,
    height: 64,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
  },
  placeholderCaught: {
    backgroundColor: Palette.secondary,
    borderColor: Surface.card,
  },
  placeholderMissing: {
    backgroundColor: UniCorporate.lightGray,
    borderColor: UniCorporate.lightGray,
  },
  placeholderLetter: {
    color: Surface.card,
    fontSize: 22,
  },
});
