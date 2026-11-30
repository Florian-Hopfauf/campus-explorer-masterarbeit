import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { GameCard } from '@/components/game/game-card';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';
import { useRallyeStore } from '../rallyes/rallye-store';
import { useChallengeStore } from '../challenges/challenge-store';
import { useFigureStore } from './figure-store';
import { SiggiAvatar } from './appearance/siggi-avatar';
import { siggiTask } from './siggi-task';
import { stationTarget, useGoToRallyeStation } from '../rallyes/go-to-station';
import { rallyes } from '@/data/rallyes';
import { challenges } from '@/data/challenges';
import { siggiFigures } from '@/data/siggi-figures';

// Only the wrapper is animated; the expo-gl canvas is never resized.
const FULL_AVATAR_WIDTH = 260;
const FULL_AVATAR_HEIGHT = FULL_AVATAR_WIDTH * 1.3;
const SHRUNK_AVATAR_WIDTH = 160;
const SHRUNK_AVATAR_HEIGHT = SHRUNK_AVATAR_WIDTH * 1.3;
const SHRUNK_SCALE = SHRUNK_AVATAR_WIDTH / FULL_AVATAR_WIDTH;
const AVATAR_MOVE_DURATION = 380;
const WOBBLE_START_DELAY = 260;
const BUBBLE_FADE_DELAY = 180;
const BUBBLE_FADE_DURATION = 220;
const BUBBLE_MAX_WIDTH_OPEN = 340;
// The open bubble deliberately covers the map's right button column.
const RIGHT_EDGE_INSET = Spacing.four;

export function SiggiGreeting() {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const { activeRallyeId, isGroupMode, groupMembers, currentMemberIndex } = useRallyeStore();
  const { statusFor } = useChallengeStore();
  const { collectedCount, collectedFigureIds } = useFigureStore();
  const goToStation = useGoToRallyeStation();

  // 0 = collapsed/full-size, 1 = expanded/shrunk.
  const openProgress = useSharedValue(0);
  const wobble = useSharedValue(0);
  const bubbleOpacity = useSharedValue(0);

  useEffect(() => {
    if (expanded) {
      openProgress.value = withTiming(1, { duration: AVATAR_MOVE_DURATION });
      wobble.value = withDelay(
        WOBBLE_START_DELAY,
        withSequence(
          withTiming(-0.06, { duration: 70 }),
          withTiming(0.06, { duration: 110 }),
          withTiming(0, { duration: 90 })
        )
      );
      // Staggered: he steps aside, then speaks.
      bubbleOpacity.value = withDelay(BUBBLE_FADE_DELAY, withTiming(1, { duration: BUBBLE_FADE_DURATION }));
    } else {
      openProgress.value = withTiming(0, { duration: AVATAR_MOVE_DURATION });
      // Otherwise closing mid-wobble leaves Siggi tilted at rest.
      wobble.value = withTiming(0, { duration: 120 });
      bubbleOpacity.value = 0;
    }
    // driven purely by `expanded`, shared values intentionally excluded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  const avatarOuterAnimatedStyle = useAnimatedStyle(() => ({
    width: interpolate(openProgress.value, [0, 1], [FULL_AVATAR_WIDTH, SHRUNK_AVATAR_WIDTH]),
    height: interpolate(openProgress.value, [0, 1], [FULL_AVATAR_HEIGHT, SHRUNK_AVATAR_HEIGHT]),
  }));

  const avatarInnerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(openProgress.value, [0, 1], [1, SHRUNK_SCALE]) },
      { rotate: `${wobble.value}rad` },
    ],
  }));

  const bubbleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: bubbleOpacity.value,
  }));

  // Auto-expand when a rallye becomes active. Starts at null so an already
  // active rallye on first render expands too.
  const [prevActiveRallyeId, setPrevActiveRallyeId] = useState<string | null>(null);
  if (activeRallyeId !== prevActiveRallyeId) {
    setPrevActiveRallyeId(activeRallyeId);
    if (activeRallyeId) setExpanded(true);
  }

  const rallye = activeRallyeId ? rallyes.find((r) => r.id === activeRallyeId) : undefined;
  const nextChallengeId = rallye?.challengeIds.find((id) => statusFor(id) !== 'completed');
  const nextChallenge = nextChallengeId ? challenges.find((c) => c.id === nextChallengeId) : undefined;

  let message = t('home.siggiGreeting');
  // A placeless question (answered in Tours) has no route to preview.
  const wayKind = nextChallenge && stationTarget(nextChallenge, collectedFigureIds)?.kind;
  const showWay = wayKind === 'poi' || wayKind === 'figure';
  // The way button replaces "Ask Siggi"; the map has its own chat button.
  const wayTarget = rallye && showWay ? nextChallenge : undefined;
  if (rallye && nextChallenge) {
    const task = siggiTask(nextChallenge);
    message = t(task.key, task.params);
  } else if (rallye && !nextChallengeId) {
    message = t('home.siggiTask.done', { bonus: rallye.rewardPoints });
  }

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Right inset only while open, so the lone avatar stays centered. */}
      <View style={[styles.row, expanded && styles.rowExpanded]} pointerEvents="box-none">
        <Animated.View style={[styles.avatarOuter, avatarOuterAnimatedStyle]} pointerEvents="box-none">
          <Animated.View style={[styles.avatarInner, avatarInnerAnimatedStyle]} pointerEvents="box-none">
            {/* Canvas is a sibling, not a child: on Android a Pressable's hit
                rect grows to cover overflowing children, even pointerEvents="none". */}
            <View pointerEvents="none" style={styles.avatarCanvas}>
              <SiggiAvatar size={FULL_AVATAR_WIDTH} />
            </View>
            <Pressable
              onPress={() => setExpanded((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={t(expanded ? 'home.siggiCollapse' : 'home.siggiExpand')}
              style={styles.avatarPressable}
            />
          </Animated.View>
        </Animated.View>
        {expanded && (
          <Animated.View style={[styles.bubbleWrapper, bubbleAnimatedStyle]}>
            <GameCard style={styles.bubble}>
              <Pressable
                onPress={() => setExpanded(false)}
                accessibilityRole="button"
                accessibilityLabel={t('home.siggiCloseBubble')}
                style={styles.closeButton}>
                <Ionicons name="close" size={16} color={Palette.primary} />
              </Pressable>
              <ThemedText style={styles.messageText}>{message}</ThemedText>
              {/* Opens a route preview, no navigation yet. */}
              {wayTarget && (
                <Pressable
                  onPress={() => goToStation(wayTarget)}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.siggiTask.showWay')}
                  style={styles.showWayButton}>
                  <Ionicons name="navigate" size={14} color={Surface.card} />
                  <ThemedText type="smallBold" numberOfLines={1} style={styles.askButtonLabel}>
                    {t('home.siggiTask.showWay')}
                  </ThemedText>
                </Pressable>
              )}
              {!rallye && collectedCount > 0 && (
                <ThemedText type="small" style={styles.figureProgress}>
                  {t('home.siggiFigureProgress', {
                    done: collectedCount,
                    total: siggiFigures.length,
                  })}
                </ThemedText>
              )}
              {activeRallyeId && isGroupMode && groupMembers.length > 0 && (
                <ThemedText type="small" style={styles.turnIndicator}>
                  {t('map.rallye.turnIndicator', { name: groupMembers[currentMemberIndex] })}
                </ThemedText>
              )}
              {!wayTarget && (
                <Link href="/chatbot" asChild>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('chatbot.askSiggiButton')}
                    style={styles.askButton}>
                    <ThemedText type="smallBold" style={styles.askButtonLabel}>
                      {t('chatbot.askSiggiButton')}
                    </ThemedText>
                  </Pressable>
                </Link>
              )}
            </GameCard>
          </Animated.View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    // The parent only centers; row's 100% needs a definite width here.
    width: '100%',
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    width: '100%',
  },
  rowExpanded: {
    paddingRight: RIGHT_EDGE_INSET,
  },
  avatarOuter: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    // Feet cropped into the tab bar; a transform so the bubble stays put.
    transform: [{ translateY: Spacing.four }],
  },
  avatarInner: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  avatarPressable: {
    // Covers only the body; touches outside the box reach the map.
    width: 120,
    height: 160,
    overflow: 'visible',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  avatarCanvas: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
  },
  bubbleWrapper: {
    flexShrink: 1,
    // Up toward his head and tucked in past the row gap.
    alignSelf: 'flex-start',
    marginTop: Spacing.two,
    marginLeft: -Spacing.four,
  },
  bubble: {
    maxWidth: BUBBLE_MAX_WIDTH_OPEN + 20,
    padding: Spacing.four,
    borderBottomColor: Palette.secondary,
    borderBottomWidth: 3,
    borderBottomLeftRadius: 4, // speech bubble "tail"
  },
  closeButton: {
    position: 'absolute',
    top: Spacing.one,
    right: Spacing.one,
    zIndex: 1,
    padding: Spacing.two,
  },
  messageText: {
    paddingRight: Spacing.three,
  },
  turnIndicator: {
    marginTop: Spacing.one,
  },
  figureProgress: {
    marginTop: Spacing.one,
  },
  askButton: {
    marginTop: Spacing.two,
    alignSelf: 'flex-start',
    backgroundColor: Palette.secondary,
    borderRadius: Radii.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  askButtonLabel: { color: Surface.card },
  showWayButton: {
    marginTop: Spacing.two,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    backgroundColor: Palette.game,
    borderRadius: Radii.pill,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
});
