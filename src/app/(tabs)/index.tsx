import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameCard } from '@/components/game/game-card';
import { IconCircle } from '@/components/game/icon-circle';
import { ThemedText } from '@/components/themed-text';
import { Depth, Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { campusPois, type Poi } from '@/data/campus-pois';
import type { Challenge } from '@/data/challenges';
import CampusMap, { type FocusRequest, type MapStyleOption } from '@/modules/map/campus-map';
import { EMERGENCY_BUTTON_SIZE, EmergencyButton } from '@/modules/emergency/emergency-button';
import { PoiSearch, POI_SEARCH_INPUT_HEIGHT } from '@/modules/map/poi-search';
import { stationPoi } from '@/modules/rallyes/go-to-station';
import { SiggiGreeting } from '@/modules/siggi/siggi-greeting';
import { useAppLanguage } from '@/i18n/use-app-language';

// Overlays use pointerEvents="box-none" so the map stays interactive.
const SEARCH_BAR_TOP = Spacing.one;

// The filter panel hangs below row 2 (input + gap + chip row).
const FILTER_BUTTON_SIZE = 44;
const FILTER_PANEL_TOP =
  POI_SEARCH_INPUT_HEIGHT + Spacing.one + FILTER_BUTTON_SIZE + Spacing.one;

export default function MapTab() {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { focusPoiId, focusFigureId, routeTo, navTs } = useLocalSearchParams<{
    focusPoiId?: string;
    focusFigureId?: string;
    routeTo?: string;
    navTs?: string;
  }>();

  const [mapStyle, setMapStyle] = useState<MapStyleOption>('playful');
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const filtersChanged = mapStyle !== 'playful';
  // Siggi and the POI card share bottom-center; hide Siggi while the card is up.
  const [poiOpen, setPoiOpen] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [arOpen, setArOpen] = useState(false);

  useEffect(() => {
    const target = focusPoiId
      ? ({ kind: 'poi', id: focusPoiId } as const)
      : focusFigureId
        ? ({ kind: 'figure', id: focusFigureId } as const)
        : undefined;
    const poi = target && stationPoi(target, lang, t);
    if (poi) {
      setFocusRequest((prev) => ({
        poi,
        nonce: (prev?.nonce ?? 0) + 1,
        routeTo: routeTo === 'true',
      }));
    }
    // navTs forces a re-focus when the other params repeat. The language is
    // read, not tracked: switching it must not re-focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusPoiId, focusFigureId, routeTo, navTs]);

  function handleSelectPoi(poi: Poi) {
    setFocusRequest((prev) => ({ poi, nonce: (prev?.nonce ?? 0) + 1 }));
  }

  // A challenge without a place has nowhere on the map to go.
  function handleSelectChallenge(challenge: Challenge) {
    const poi = challenge.poiId
      ? campusPois.find((p) => p.id === challenge.poiId)
      : undefined;
    if (poi) {
      handleSelectPoi(poi);
      return;
    }
    router.push('/challenges');
  }

  // Pre-filled on the chat screen, not auto-sent.
  function handleAskSiggi(query: string) {
    router.push({ pathname: '/chatbot', params: { q: query } });
  }

  return (
    <View style={styles.container}>
      <CampusMap
        focusRequest={focusRequest}
        mapStyle={mapStyle}
        onPoiOpenChange={setPoiOpen}
        onNavigatingChange={setNavigating}
        onArOpenChange={setArOpen}
      />
      {!navigating && !arOpen && (
        <View
          style={[styles.emergencyOverlay, { top: insets.top + SEARCH_BAR_TOP }]}
          pointerEvents="box-none">
          <EmergencyButton />
        </View>
      )}
      {!navigating && !arOpen && (
      <View
        style={[styles.searchOverlay, { top: insets.top + SEARCH_BAR_TOP }]}
        pointerEvents="box-none">
        <PoiSearch
          pois={campusPois}
          onSelect={handleSelectPoi}
          onSelectChallenge={handleSelectChallenge}
          onAskSiggi={handleAskSiggi}
          inputTrailingSpace={EMERGENCY_BUTTON_SIZE + Spacing.two}
          filterSlot={
            <Pressable
              onPress={() => setFilterPanelOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={t('map.filterButton')}
              style={[
                styles.filterButton,
                (filterPanelOpen || filtersChanged) && styles.filterButtonActive,
              ]}>
              <Ionicons
                name="filter"
                size={20}
                color={filterPanelOpen || filtersChanged ? '#FFFFFF' : Palette.primary}
              />
            </Pressable>
          }
        />
        <Pressable
          onPress={() => router.push('/chatbot')}
          accessibilityRole="button"
          accessibilityLabel={t('chatbot.askSiggiButton')}
          style={styles.askSiggiButton}>
          <Ionicons name="chatbubble-ellipses" size={24} color={Palette.primary} />
        </Pressable>
        {filterPanelOpen && (
          <GameCard floating style={styles.filterPanel}>
            <View style={styles.filterPanelHeader}>
              <ThemedText type="smallBold">{t('map.filterPanel.title')}</ThemedText>
              <Pressable
                onPress={() => setFilterPanelOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('map.filterPanel.close')}
                hitSlop={Spacing.two}>
                <IconCircle
                  size="sm"
                  color={UniCorporate.lightGray}
                  icon="close"
                  iconColor={UniCorporate.grayBlue}
                />
              </Pressable>
            </View>

            <View style={styles.filterPanelColumn}>
              <ThemedText type="small">{t('map.filterPanel.styleToggleLabel')}</ThemedText>
              <View style={styles.segmentedControl}>
                {(
                  [
                    ['standard', t('map.filterPanel.styleStandard')],
                    ['playful', t('map.filterPanel.stylePlayful')],
                    ['satellite', t('map.filterPanel.styleSatellite')],
                  ] as [MapStyleOption, string][]
                ).map(([option, label]) => (
                  <Pressable
                    key={option}
                    onPress={() => setMapStyle(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: mapStyle === option }}
                    style={[styles.segment, mapStyle === option && styles.segmentActive]}>
                    <ThemedText
                      type="small"
                      style={mapStyle === option ? styles.segmentTextActive : undefined}>
                      {label}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          </GameCard>
        )}
      </View>
      )}
      {!poiOpen && !navigating && !arOpen && (
        <View style={styles.bottomCenterOverlay} pointerEvents="box-none">
          <SiggiGreeting />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchOverlay: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
  },
  emergencyOverlay: {
    position: 'absolute',
    right: Spacing.three,
    zIndex: 1000,
    ...Depth.floating,
  },
  bottomCenterOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    // Above the map's buttons (zIndex 10): the Siggi bubble covers them on purpose.
    zIndex: 20,
  },
  filterButton: {
    width: FILTER_BUTTON_SIZE,
    height: FILTER_BUTTON_SIZE,
    borderRadius: Radii.md,
    backgroundColor: Surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...Depth.raised,
  },
  filterPanel: {
    position: 'absolute',
    top: FILTER_PANEL_TOP,
    right: 0,
    width: 260,
    borderRadius: Radii.md,
    gap: Spacing.three,
  },
  filterPanelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filterPanelColumn: {
    gap: Spacing.one,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: UniCorporate.lightGray,
    borderRadius: Radii.sm,
    padding: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.half,
    borderRadius: Radii.sm - 2,
  },
  segmentActive: {
    backgroundColor: Palette.game,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  filterButtonActive: {
    backgroundColor: Palette.primary,
  },
  askSiggiButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: Surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...Depth.raised,
  },
});
