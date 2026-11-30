import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { GameButton } from '@/components/game/game-button';
import { GameCard } from '@/components/game/game-card';
import { IconCircle } from '@/components/game/icon-circle';
import { ThemedText } from '@/components/themed-text';
import { Palette, Radii, Spacing, Surface } from '@/constants/theme';
import { challenges, type Challenge, type FindPlaceChallenge, type KnowledgeChallenge } from '@/data/challenges';
import { useChallengeStore } from '@/modules/challenges/challenge-store';
import { QuizAnswer } from '@/modules/challenges/quiz-answer';
import { remainingSeconds } from '@/modules/challenges/timer';
import { useProfile } from '@/modules/profile/profile-store';
import { useRallyeStore } from '@/modules/rallyes/rallye-store';
import { collectChallengeProgress, collectedForChallenge } from '@/modules/siggi/figures';
import { useFigureStore } from '@/modules/siggi/figure-store';
import { useGoToRallyeStation } from '@/modules/rallyes/go-to-station';
import { useAppLanguage } from '@/i18n/use-app-language';

// No scroll container of its own: the /challenges route and the tours tab embed it.

function hasTimerOption(challenge: Challenge): challenge is FindPlaceChallenge {
  return (
    challenge.type === 'find-place' &&
    challenge.timerSeconds !== undefined &&
    challenge.timerBonusPoints !== undefined
  );
}

// Local state: the timer choice only matters for the upcoming accept() call.
function AvailableActions({
  challenge,
  onAccept,
  onAcceptTimed,
  onDecline,
}: {
  challenge: Challenge;
  onAccept: () => void;
  onAcceptTimed: () => void;
  onDecline: () => void;
}) {
  const { t } = useTranslation();
  const [timed, setTimed] = useState(false);

  return (
    <View>
      {hasTimerOption(challenge) && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: timed }}
          onPress={() => setTimed((prev) => !prev)}
          style={[styles.timerChip, timed && styles.timerChipActive]}>
          <ThemedText
            type="small"
            style={timed ? styles.timerChipTextActive : styles.timerChipText}>
            {t('challenges.timerToggleLabel', {
              // guarded by caller via hasTimerOption, same as TimerCountdown below
              minutes: Math.round((challenge.timerSeconds as number) / 60),
              bonus: challenge.timerBonusPoints,
            })}
          </ThemedText>
        </Pressable>
      )}
      <View style={styles.actions}>
        <GameButton
          label={t('challenges.accept')}
          onPress={() => (timed ? onAcceptTimed() : onAccept())}
          style={styles.acceptButton}
        />
        <GameButton label={t('challenges.decline')} variant="ghost" onPress={onDecline} />
      </View>
    </View>
  );
}

// Own component so the 1 s interval only runs for cards that need it.
function TimerCountdown({
  challenge,
  startedAt,
}: {
  challenge: FindPlaceChallenge;
  startedAt: number;
}) {
  const { t } = useTranslation();
  // Safe because acceptTimed(), the only source of `startedAt`, is reachable
  // only through the hasTimerOption-gated chip.
  const timerSeconds = challenge.timerSeconds as number;
  const [now, setNow] = useState(() => Date.now());
  const remaining = remainingSeconds(startedAt, timerSeconds, now);
  const expired = remaining <= 0;

  useEffect(() => {
    if (expired) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [expired]);

  if (expired) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        {t('challenges.timerExpired')}
      </ThemedText>
    );
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const time = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  return (
    <ThemedText type="small" themeColor="textSecondary">
      {t('challenges.timerRemaining', { time })}
    </ThemedText>
  );
}

// Lets a parent scroll container bring a card into view (e.g. a placeless quiz).
export interface ChallengeListHandle {
  scrollToChallenge: (challengeId: string, scrollViewRef: React.RefObject<ScrollView | null>) => void;
}

export const ChallengeList = forwardRef<ChallengeListHandle>(function ChallengeList(_props, ref) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const { statusFor, startedAtFor, accept, acceptTimed, decline, complete } = useChallengeStore();
  const { addPoints } = useProfile();
  const { isChallengeLocked } = useRallyeStore();
  const { collectedFigureIds } = useFigureStore();
  const goToStation = useGoToRallyeStation();
  const cardRefs = useRef<Record<string, View | null>>({});
  // A correct answer completes the challenge and would unmount QuizAnswer before
  // its feedback draws; keep it mounted until its PointsBurst has finished.
  const [justAnsweredId, setJustAnsweredId] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    scrollToChallenge(challengeId, scrollViewRef) {
      const card = cardRefs.current[challengeId];
      // Fabric's measureLayout needs a native-component ref, not a findNodeHandle() number.
      const scrollNode = scrollViewRef.current?.getNativeScrollRef();
      if (!card || !scrollNode) return;
      card.measureLayout(
        scrollNode,
        (_x, y) => scrollViewRef.current?.scrollTo({ y: Math.max(y - Spacing.three, 0), animated: true }),
        () => {}
      );
    },
  }));

  return (
    <>
      {challenges.map((challenge) => {
        const status = statusFor(challenge.id);
        // A later step of the running rallye is shown but locked until reached.
        const locked = isChallengeLocked(challenge.id);
        const isKnowledge = challenge.type === 'knowledge';
        const isCollect = challenge.type === 'collect-figures';
        const isPhoto = challenge.type === 'photo';
        const showQuiz =
          challenge.type === 'knowledge' &&
          !locked &&
          (status === 'active' || (status === 'completed' && justAnsweredId === challenge.id));
        const timedStart =
          challenge.type === 'find-place' ? startedAtFor(challenge.id) : undefined;
        let cardSurface: 'mintStrong' | 'ice' | 'sand' | 'cream' = 'cream';
        if (status === 'completed') {
          cardSurface = 'mintStrong';
        } else if (isKnowledge) {
          cardSurface = 'ice';
        } else if (isCollect || isPhoto) {
          cardSurface = 'sand';
        }

        return (
          <View key={challenge.id} ref={(el) => { cardRefs.current[challenge.id] = el; }}>
          <GameCard
            testID={`challenge-card-${challenge.id}`}
            surface={cardSurface}
            style={status === 'declined' || locked ? styles.cardDeclined : undefined}>
            <View style={styles.titleRow}>
              <IconCircle
                size="sm"
                color={
                  isKnowledge
                    ? Palette.secondary
                    : isCollect || isPhoto
                      ? Palette.accent
                      : Palette.game
                }
                emoji={isKnowledge ? '🧠' : isCollect ? '🧩' : isPhoto ? '📸' : '📍'}
              />
              <View style={styles.titleText}>
                <ThemedText type="smallBold">{challenge.title[lang]}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t(
                    isKnowledge
                      ? 'challenges.typeKnowledge'
                      : isCollect
                        ? 'challenges.typeCollect'
                        : isPhoto
                          ? 'challenges.typePhoto'
                          : 'challenges.typeFindPlace'
                  )}
                </ThemedText>
              </View>
              <View
                style={styles.pointsChip}
                accessible
                accessibilityLabel={t('profile.points', { count: challenge.points })}>
                <ThemedText type="smallBold" style={styles.pointsChipText}>
                  ⭐ {challenge.points}
                </ThemedText>
              </View>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {challenge.description[lang]}
            </ThemedText>
            {locked && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('challenges.lockedByRallye')}
              </ThemedText>
            )}
            {!locked && status === 'available' && !isCollect && (
              <AvailableActions
                challenge={challenge}
                onAccept={() => accept(challenge.id)}
                onAcceptTimed={() => acceptTimed(challenge.id)}
                onDecline={() => decline(challenge.id)}
              />
            )}
            {/* Figures are collected in the AR view, not accepted here. */}
            {!locked && isCollect && status === 'available' && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('challenges.collectHint')}
              </ThemedText>
            )}
            {!locked && isCollect && status === 'active' && challenge.type === 'collect-figures' && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('challenges.collectProgress', collectChallengeProgress(collectedForChallenge(challenge, collectedFigureIds), challenge))}
              </ThemedText>
            )}
            {!locked && status === 'active' && challenge.type === 'find-place' && (
              timedStart !== undefined ? (
                <TimerCountdown challenge={challenge} startedAt={timedStart} />
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('challenges.activeHint')}
                </ThemedText>
              )
            )}
            {!locked && status === 'active' && isPhoto && (
              <ThemedText type="small" themeColor="textSecondary">
                {t('challenges.activeHintPhoto')}
              </ThemedText>
            )}
            {!locked && status === 'active' && challenge.poiId && !isCollect && (
              <GameButton
                label={t('challenges.goThere')}
                icon="navigate"
                onPress={() => goToStation(challenge)}
              />
            )}
            {showQuiz && (
              <>
                {status === 'active' && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('challenges.activeHintKnowledge')}
                  </ThemedText>
                )}
                <QuizAnswer
                  challenge={challenge as KnowledgeChallenge}
                  onComplete={() => {
                    setJustAnsweredId(challenge.id);
                    complete(challenge.id);
                    addPoints(challenge.points);
                  }}
                  onCelebrationDone={() =>
                    setJustAnsweredId((prev) => (prev === challenge.id ? null : prev))
                  }
                />
              </>
            )}
            {status === 'completed' && !showQuiz && (
              <ThemedText type="smallBold" style={styles.completedText}>
                ⭐ {t('challenges.completed')}
              </ThemedText>
            )}
            {!locked && status === 'declined' && (
              <View style={styles.actions}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.declinedText}>
                  {t('challenges.declined')}
                </ThemedText>
                <GameButton
                  label={t('challenges.acceptAnyway')}
                  variant="ghost"
                  size="sm"
                  onPress={() => accept(challenge.id)}
                />
              </View>
            )}
          </GameCard>
          </View>
        );
      })}
    </>
  );
});

const styles = StyleSheet.create({
  cardDeclined: {
    opacity: 0.6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  titleText: {
    flex: 1,
    gap: 0,
  },
  pointsChip: {
    backgroundColor: Surface.sand,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radii.pill,
  },
  pointsChipText: {
    color: Palette.gameDark,
  },
  timerChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: Surface.sand,
    backgroundColor: Surface.sand,
    marginBottom: Spacing.one,
  },
  timerChipActive: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  timerChipText: {
    color: Palette.gameDark,
  },
  timerChipTextActive: {
    color: Palette.gameDark,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  acceptButton: {
    flex: 1,
  },
  declinedText: {
    flex: 1,
  },
  completedText: {
    color: Palette.success,
  },
});
