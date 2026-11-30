import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Palette, Radii, Spacing, Surface, UniCorporate } from '@/constants/theme';
import { rallyes as rallyesData } from '@/data/rallyes';
import { ChallengeList, type ChallengeListHandle } from '@/modules/challenges/challenge-list';
import { RallyePath } from '@/modules/rallyes/rallye-path';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { useAppLanguage } from '@/i18n/use-app-language';

// Top padding clears the status bar: this tab has no header.
const CONTENT_TOP = Spacing.three;

export default function ToursScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { activeRallyeId } = useRallyeStore();
  const lang = useAppLanguage();

  const params = useLocalSearchParams<{ rallyeId?: string; navTs?: string }>();
  const scrollViewRef = useRef<ScrollView>(null);
  const challengeListRef = useRef<ChallengeListHandle>(null);

  // Derived, not seeded into useState: activeRallyeId is null until hydration.
  // A tapped chip wins from then on.
  const [tappedRallyeId, setTappedRallyeId] = useState<string | null>(null);

  // navTs re-runs this even when the same rallyeId is linked twice.
  useEffect(() => {
    if (params.rallyeId) {
      setTappedRallyeId(params.rallyeId);
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [params.rallyeId, params.navTs]);

  const selectedRallyeId = tappedRallyeId ?? activeRallyeId ?? rallyesData[0]?.id ?? null;

  const selectedRallye = rallyesData.find((r) => r.id === selectedRallyeId);

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + CONTENT_TOP, paddingBottom: insets.bottom + Spacing.six },
        ]}>
        {/* ── Rallyes ─────────────────────────────────────────── */}
        <View style={styles.section}>
          <ThemedText type="defaultSemiBold">{t('tours.rallyesHeading')}</ThemedText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.rallyeChipScroll}>
            {rallyesData.map((rallye) => {
              const isSelected = rallye.id === selectedRallyeId;
              return (
                <Pressable
                  key={rallye.id}
                  onPress={() => setTappedRallyeId(rallye.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[styles.rallyeChip, isSelected && styles.rallyeChipSelected]}>
                  <ThemedText
                    type="smallBold"
                    style={isSelected ? styles.rallyeChipTextSelected : styles.rallyeChipText}>
                    {rallye.title[lang]}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>
          {selectedRallye && (
            <RallyePath
              key={selectedRallye.id}
              rallye={selectedRallye}
              lang={lang}
              t={t}
              onFocusPlacelessChallenge={(challengeId) =>
                challengeListRef.current?.scrollToChallenge(challengeId, scrollViewRef)
              }
            />
          )}
        </View>

        {/* ── Free challenges ─────────────────────────────────── */}
        <View style={styles.section}>
          <ThemedText type="defaultSemiBold">{t('tours.challengesHeading')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('tours.challengesSubheading')}
          </ThemedText>
          <View style={styles.challengeList}>
            <ChallengeList ref={challengeListRef} />
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: Spacing.three, gap: Spacing.five },
  section: { gap: Spacing.two },
  challengeList: { gap: Spacing.three, marginTop: Spacing.one },
  rallyeChipScroll: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.one,
  },
  rallyeChip: {
    backgroundColor: UniCorporate.lightGray,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
  },
  rallyeChipSelected: {
    backgroundColor: Palette.game,
  },
  rallyeChipText: {
    color: UniCorporate.blue,
  },
  rallyeChipTextSelected: {
    color: Surface.card,
  },
});
