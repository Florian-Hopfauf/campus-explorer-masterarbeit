import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { GameCard } from '@/components/game/game-card';
import { ThemedText } from '@/components/themed-text';
import { Depth, Radii, Spacing, Surface } from '@/constants/theme';
import type { Poi, PoiCategory } from '@/data/campus-pois';
import { challenges as challengesData, type Challenge } from '@/data/challenges';
import { useTheme } from '@/hooks/use-theme';
import { useAppLanguage } from '@/i18n/use-app-language';

import { filterChallenges } from './challenge-search';
import { POI_CATEGORY_COLOR } from './poi-presentation';

const MAX_RESULTS = 6;

// The map screen anchors its filter panel below this row.
export const POI_SEARCH_INPUT_HEIGHT = 44;

// Quick-access chips; missing ids are skipped.
const FAVORITE_POI_IDS = ['us-library', 'us-mensa', 'us-service'];

export function pickFavoritePois(pois: Poi[], ids: string[] = FAVORITE_POI_IDS): Poi[] {
  return ids
    .map((id) => pois.find((poi) => poi.id === id))
    .filter((poi): poi is Poi => poi !== undefined);
}

// Case-insensitive substring match on the name and the caller's localized category label.
export function filterPois(
  pois: Poi[],
  query: string,
  categoryLabels: Record<PoiCategory, string>,
  limit: number = MAX_RESULTS
): Poi[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return [];
  }
  return pois
    .filter(
      (poi) =>
        poi.name.toLowerCase().includes(q) ||
        (categoryLabels[poi.category] ?? '').toLowerCase().includes(q)
    )
    .slice(0, limit);
}

// Finds places and challenges; with no match the query goes to Siggi.
// `inputTrailingSpace` keeps room for the emergency button. The chip row stays
// mounted while typing so `filterSlot` doesn't disappear.
export function PoiSearch({
  pois,
  onSelect,
  onSelectChallenge,
  onAskSiggi,
  inputTrailingSpace = 0,
  filterSlot,
}: {
  pois: Poi[];
  onSelect: (poi: Poi) => void;
  onSelectChallenge?: (challenge: Challenge) => void;
  onAskSiggi?: (query: string) => void;
  inputTrailingSpace?: number;
  filterSlot?: ReactNode;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const categoryLabels = useMemo(
    () =>
      Object.fromEntries(
        (Object.keys(POI_CATEGORY_COLOR) as PoiCategory[]).map((category) => [
          category,
          t(`map.category.${category}`),
        ])
      ) as Record<PoiCategory, string>,
    [t]
  );

  const results = useMemo(
    () => filterPois(pois, query, categoryLabels),
    [pois, query, categoryLabels]
  );

  const challengeResults = useMemo(
    () => (onSelectChallenge ? filterChallenges(challengesData, query, lang) : []),
    [query, lang, onSelectChallenge]
  );

  const favoritePois = useMemo(() => pickFavoritePois(pois), [pois]);

  const showResults = query.trim().length > 0;

  function handleSelect(poi: Poi) {
    onSelect(poi);
    setQuery('');
    Keyboard.dismiss();
  }

  return (
    <View style={styles.container}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('map.search.placeholder')}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={t('map.search.inputLabel')}
        returnKeyType="search"
        style={[styles.input, { color: theme.text, marginRight: inputTrailingSpace }]}
      />
      {showResults && (
        <GameCard style={styles.results}>
          {results.length > 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                {t('map.search.sectionPlaces')}
              </ThemedText>
              {results.map((poi) => (
                <Pressable
                  key={poi.id}
                  onPress={() => handleSelect(poi)}
                  accessibilityRole="button"
                  accessibilityLabel={poi.name}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: theme.backgroundSelected },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: POI_CATEGORY_COLOR[poi.category] },
                    ]}
                  />
                  <View style={styles.rowText}>
                    <ThemedText type="smallBold">{poi.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {categoryLabels[poi.category]}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </>
          )}
          {challengeResults.length > 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary" style={styles.sectionLabel}>
                {t('map.search.sectionChallenges')}
              </ThemedText>
              {challengeResults.map((challenge) => (
                <Pressable
                  key={challenge.id}
                  onPress={() => {
                    onSelectChallenge?.(challenge);
                    setQuery('');
                    Keyboard.dismiss();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={challenge.title[lang]}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: theme.backgroundSelected },
                  ]}
                >
                  <ThemedText style={styles.resultGlyph}>
                    {challenge.type === 'knowledge' ? '🧠' : challenge.type === 'photo' ? '📸' : '📍'}
                  </ThemedText>
                  <View style={styles.rowText}>
                    <ThemedText type="smallBold">{challenge.title[lang]}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                      {challenge.description[lang]}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </>
          )}
          {results.length === 0 && challengeResults.length === 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
                {t('map.search.noResults')}
              </ThemedText>
              {onAskSiggi && (
                <Pressable
                  onPress={() => {
                    onAskSiggi(query.trim());
                    setQuery('');
                    Keyboard.dismiss();
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: theme.backgroundSelected },
                  ]}
                >
                  <ThemedText style={styles.resultGlyph}>💬</ThemedText>
                  <View style={styles.rowText}>
                    <ThemedText type="smallBold" numberOfLines={2}>
                      {t('map.search.askSiggi', { query: query.trim() })}
                    </ThemedText>
                  </View>
                </Pressable>
              )}
            </>
          )}
        </GameCard>
      )}
      {(favoritePois.length > 0 || filterSlot) && (
        <View style={styles.quickAccess}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
          >
            {!showResults &&
              favoritePois.map((poi) => (
                <Pressable
                  key={poi.id}
                  onPress={() => handleSelect(poi)}
                  accessibilityRole="button"
                  accessibilityLabel={poi.name}
                  style={({ pressed }) => [
                    styles.chip,
                    pressed && { backgroundColor: theme.backgroundSelected },
                  ]}
                >
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: POI_CATEGORY_COLOR[poi.category] },
                    ]}
                  />
                  <ThemedText type="small">{poi.name}</ThemedText>
                </Pressable>
              ))}
          </ScrollView>
          {filterSlot}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  input: {
    height: POI_SEARCH_INPUT_HEIGHT,
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.pill,
    fontSize: 16,
    backgroundColor: Surface.card,
    ...Depth.raised,
  },
  results: {
    position: 'absolute',
    top: POI_SEARCH_INPUT_HEIGHT + Spacing.one,
    left: 0,
    right: 0,
    borderRadius: Radii.md,
    padding: 0,
    paddingVertical: Spacing.one,
    gap: 0,
    overflow: 'hidden',
    // Above the chip row; Android also needs elevation, not just zIndex.
    zIndex: 10,
    elevation: 8,
  },
  empty: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  sectionLabel: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  resultGlyph: {
    fontSize: 16,
    width: 20,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radii.pill,
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  quickAccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  chipScroll: {
    flex: 1,
  },
  chipRow: {
    gap: Spacing.two,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    backgroundColor: Surface.card,
    ...Depth.raised,
  },
});
