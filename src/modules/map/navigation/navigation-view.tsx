import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing } from '@/constants/theme';
import type { KnowledgeChallenge } from '@/data/challenges';
import { QuizAnswer } from '@/modules/challenges/quiz-answer';
import { SiggiAvatar } from '@/modules/siggi/appearance/siggi-avatar';
import { useAppLanguage } from '@/i18n/use-app-language';

import { formatDistance, formatDuration } from '../directions';
import {
  CAMERA_ACTION,
  nextStationTexts,
  type CheckInSlot,
  type NextStationSlot,
} from '../poi-detail-card';
import { DEV_BUILD } from '@/constants/dev-build';
import { ManeuverIcon } from './maneuver-icon';
import type { ManeuverStep, RouteProgress } from './route-steps';

// Presentational turn-by-turn chrome. The overlay is `space-between`, so the
// top block must stay in the tree even when empty, else the arrival card
// slides up under the notch.

// The avatar box is 1.3x taller than this.
const ARRIVAL_SIGGI_WIDTH = 96;

export function NavigationView({
  steps,
  progress,
  destinationName,
  rerouting,
  simulate,
  onExit,
  arrivalCheckIn,
  arrivalQuiz,
  nextStation,
}: {
  steps: ManeuverStep[];
  progress: RouteProgress;
  destinationName: string;
  rerouting: boolean;
  simulate: {
    enabled: boolean;
    onToggle: () => void;
    speedMultiplier: number;
    onCycleSpeed: () => void;
  };
  onExit: () => void;
  arrivalCheckIn?: CheckInSlot;
  arrivalQuiz?: { challenge: KnowledgeChallenge; onComplete: () => void };
  nextStation?: NextStationSlot;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const insets = useSafeAreaInsets();
  const activeStep = steps[progress.activeStepIndex];

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Top maneuver banner (hidden once arrived) */}
      {!progress.arrived && activeStep ? (
        <View style={[styles.top, { paddingTop: insets.top + Spacing.two }]} pointerEvents="box-none">
          <View style={styles.banner}>
            <View style={styles.maneuverCircle}>
              <ManeuverIcon step={activeStep} />
            </View>
            <View style={styles.bannerText}>
              <ThemedText type="defaultSemiBold" style={styles.instruction} numberOfLines={2}>
                {activeStep.instruction || destinationName}
              </ThemedText>
              <ThemedText type="small" style={styles.distanceAhead}>
                {t('map.nav.inDistance', {
                  distance: formatDistance(progress.distanceToNextManeuver, lang),
                })}
              </ThemedText>
            </View>
          </View>
          {progress.offRoute && (
            <View style={styles.offRoutePill} testID="nav-off-route">
              <Ionicons name="alert-circle" size={16} color={Palette.primary} />
              <ThemedText type="small" style={styles.offRouteText}>
                {t(rerouting ? 'map.nav.recalculating' : 'map.nav.backToRoute')}
              </ThemedText>
            </View>
          )}
        </View>
      ) : (
        // Keeps the space-between layout, see above.
        <View testID="nav-top-spacer" pointerEvents="none" />
      )}

      <View style={[styles.bottom, { paddingBottom: insets.bottom + Spacing.three }]} pointerEvents="box-none">
        {progress.arrived ? (
          <ArrivalCard
            destinationName={destinationName}
            checkIn={arrivalCheckIn}
            quiz={arrivalQuiz}
            nextStation={nextStation}
            onExit={onExit}
          />
        ) : (
          <>
            {DEV_BUILD && (
            <View style={styles.simRow}>
              <Pressable
                onPress={simulate.onToggle}
                accessibilityRole="button"
                accessibilityState={{ selected: simulate.enabled }}
                accessibilityLabel={t('map.nav.simulateWalk')}
                style={[styles.simPill, simulate.enabled && styles.simPillActive]}
              >
                <Ionicons
                  name={simulate.enabled ? 'pause' : 'play'}
                  size={16}
                  color={simulate.enabled ? '#FFFFFF' : Palette.primary}
                />
                <ThemedText
                  type="small"
                  style={[styles.simText, simulate.enabled && styles.simTextActive]}
                >
                  {t('map.nav.simulateWalk')}
                </ThemedText>
              </Pressable>
              {simulate.enabled && (
                <Pressable
                  onPress={simulate.onCycleSpeed}
                  accessibilityRole="button"
                  accessibilityLabel={t('map.nav.simulateSpeed')}
                  style={styles.simPill}
                >
                  <ThemedText type="small" style={styles.simText}>
                    {simulate.speedMultiplier}×
                  </ThemedText>
                </Pressable>
              )}
            </View>
            )}
            <View style={styles.etaBar}>
              <View style={styles.etaText}>
                <ThemedText type="subtitle" style={styles.etaTime}>
                  {formatDuration(progress.remainingSeconds)}
                </ThemedText>
                <ThemedText type="small" style={styles.etaDistance}>
                  {formatDistance(progress.remainingMeters, lang)} · {destinationName}
                </ThemedText>
              </View>
              <Pressable
                onPress={onExit}
                accessibilityRole="button"
                accessibilityLabel={t('map.nav.exit')}
                style={styles.exitButton}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </Pressable>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function ArrivalCard({
  destinationName,
  checkIn,
  quiz,
  nextStation,
  onExit,
}: {
  destinationName: string;
  checkIn?: CheckInSlot;
  quiz?: { challenge: KnowledgeChallenge; onComplete: () => void };
  nextStation?: NextStationSlot;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const next = nextStation && nextStationTexts(nextStation, t);
  // While an action is pending, leaving shrinks to a small X so it doesn't
  // read as an equal choice.
  const actionPending = checkIn?.status === 'active' || checkIn?.status === 'camera';
  return (
    <View style={styles.arrivalCard}>
      {actionPending && (
        <Pressable
          onPress={onExit}
          accessibilityRole="button"
          accessibilityLabel={t('map.nav.exit')}
          hitSlop={Spacing.two}
          style={styles.arrivalClose}
        >
          <Ionicons name="close" size={20} color={Palette.primary} />
        </Pressable>
      )}
      <View style={styles.siggiArrival} pointerEvents="none" testID="nav-arrival-siggi">
        <SiggiAvatar size={ARRIVAL_SIGGI_WIDTH} />
      </View>
      <ThemedText type="subtitle" style={styles.arrivalTitle}>
        {t(checkIn?.status === 'completed' || nextStation ? 'map.nav.stationDone' : 'map.nav.arrived')}
      </ThemedText>
      <ThemedText type="small" style={styles.arrivalBody}>
        {destinationName}
      </ThemedText>

      {checkIn?.status === 'active' && (
        <Pressable
          onPress={checkIn.onCheckIn}
          disabled={!checkIn.withinRange}
          accessibilityRole="button"
          accessibilityLabel={t(
            checkIn.withinRange ? 'challenges.checkIn' : 'challenges.checkInTooFar'
          )}
          style={[styles.primaryButton, !checkIn.withinRange && styles.disabledButton]}
        >
          <ThemedText type="defaultSemiBold" style={styles.primaryButtonLabel}>
            {t(checkIn.withinRange ? 'challenges.checkIn' : 'challenges.checkInTooFar')}
          </ThemedText>
        </Pressable>
      )}
      {checkIn?.status === 'camera' && (
        <Pressable
          onPress={checkIn.onOpen}
          disabled={!checkIn.withinRange}
          accessibilityRole="button"
          accessibilityLabel={t(
            checkIn.withinRange ? CAMERA_ACTION[checkIn.kind].labelKey : 'challenges.checkInTooFar'
          )}
          style={[styles.primaryButton, !checkIn.withinRange && styles.disabledButton]}
        >
          <ThemedText type="defaultSemiBold" style={styles.primaryButtonLabel}>
            {t(checkIn.withinRange ? CAMERA_ACTION[checkIn.kind].labelKey : 'challenges.checkInTooFar')}
          </ThemedText>
        </Pressable>
      )}

      {/* Held back while a check-in is pending: never two tasks at once. */}
      {quiz && checkIn?.status !== 'active' && (
        <View style={styles.arrivalQuiz}>
          <QuizAnswer challenge={quiz.challenge} onComplete={quiz.onComplete} />
        </View>
      )}

      {/* Never continues automatically; "Later" ends navigation like "Done". */}
      {nextStation && next && (
        <>
          <ThemedText type="small" style={styles.arrivalBody}>
            {next.upNext}
          </ThemedText>
          {next.turn && (
            <ThemedText type="smallBold" style={styles.arrivalBody}>
              {next.turn}
            </ThemedText>
          )}
          <Pressable
            onPress={nextStation.onContinue}
            disabled={nextStation.loading}
            accessibilityRole="button"
            accessibilityLabel={next.label}
            style={[styles.primaryButton, nextStation.loading && styles.disabledButton]}
          >
            <ThemedText type="defaultSemiBold" style={styles.primaryButtonLabel}>
              {next.label}
            </ThemedText>
          </Pressable>
        </>
      )}

      {!actionPending && (
        <Pressable
          onPress={onExit}
          accessibilityRole="button"
          accessibilityLabel={t(nextStation ? 'map.nav.later' : 'map.nav.done')}
          style={styles.secondaryButton}
        >
          <ThemedText type="defaultSemiBold" style={styles.secondaryButtonLabel}>
            {t(nextStation ? 'map.nav.later' : 'map.nav.done')}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  top: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: Palette.primary,
    borderRadius: Radii.lg,
    padding: Spacing.three,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  maneuverCircle: {
    width: 56,
    height: 56,
    borderRadius: Radii.pill,
    backgroundColor: Palette.game,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: {
    flex: 1,
    gap: Spacing.half,
  },
  instruction: {
    color: '#FFFFFF',
  },
  distanceAhead: {
    color: '#FFFFFF',
    opacity: 0.85,
  },
  siggiArrival: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  offRoutePill: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    // Red is reserved for the emergency module.
    backgroundColor: Palette.accent,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.pill,
  },
  offRouteText: {
    color: Palette.primary,
  },
  bottom: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  simRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: Spacing.two,
  },
  simPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    backgroundColor: '#FFFFFF',
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Radii.pill,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  simPillActive: {
    backgroundColor: Palette.game,
  },
  simText: {
    color: Palette.primary,
  },
  simTextActive: {
    color: '#FFFFFF',
  },
  etaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    backgroundColor: Palette.primary,
    borderRadius: Radii.lg,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  etaText: {
    flex: 1,
  },
  etaTime: {
    color: '#FFFFFF',
  },
  etaDistance: {
    color: '#FFFFFF',
    opacity: 0.85,
  },
  exitButton: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    backgroundColor: Palette.gameDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrivalCard: {
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.lg,
    padding: Spacing.four,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  arrivalClose: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    zIndex: 1,
    padding: Spacing.one,
  },
  arrivalTitle: {
    color: Palette.primary,
  },
  arrivalBody: {
    color: '#333333',
    textAlign: 'center',
  },
  arrivalQuiz: {
    alignSelf: 'stretch',
  },
  primaryButton: {
    alignSelf: 'stretch',
    backgroundColor: Palette.game,
    borderRadius: Radii.md,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  primaryButtonLabel: {
    color: '#FFFFFF',
  },
  disabledButton: {
    opacity: 0.5,
  },
  secondaryButton: {
    alignSelf: 'stretch',
    borderRadius: Radii.md,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  secondaryButtonLabel: {
    color: Palette.primary,
  },
});
