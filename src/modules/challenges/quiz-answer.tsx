import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { GameButton } from '@/components/game/game-button';
import { PointsBurst } from '@/components/game/points-burst';
import { ThemedText } from '@/components/themed-text';
import { Motion, Palette, Radii, Spacing, Surface } from '@/constants/theme';
import type { KnowledgeChallenge } from '@/data/challenges';
import { useAppLanguage } from '@/i18n/use-app-language';

// A wrong answer can be retried without penalty.

export type QuizResult = 'unanswered' | 'correct' | 'wrong';

export function checkAnswer(
  challenge: KnowledgeChallenge,
  selectedIndex: number
): boolean {
  return selectedIndex === challenge.correctOptionIndex;
}

export function QuizAnswer({
  challenge,
  onComplete,
  onCelebrationDone,
}: {
  challenge: KnowledgeChallenge;
  onComplete: () => void;
  /** Fires after the correct-answer PointsBurst, so a host can unmount. */
  onCelebrationDone?: () => void;
}) {
  const { t } = useTranslation();
  const lang = useAppLanguage();
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<QuizResult>('unanswered');

  // One-shot shake: direct feedback on an action, not ambient animation.
  const shakeX = useSharedValue(0);
  useEffect(() => {
    if (result === 'wrong') {
      shakeX.value = withSequence(
        withTiming(-8, { duration: Motion.press.duration }),
        withTiming(8, { duration: Motion.press.duration }),
        withTiming(-4, { duration: Motion.press.duration }),
        withTiming(0, { duration: Motion.press.duration })
      );
    }
  }, [result, shakeX]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  function handleSubmit() {
    if (selected === null) {
      return;
    }
    if (checkAnswer(challenge, selected)) {
      setResult('correct');
      onComplete();
    } else {
      setResult('wrong');
    }
  }

  function handleRetry() {
    setSelected(null);
    setResult('unanswered');
  }

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">{challenge.question[lang]}</ThemedText>
      <Animated.View style={[styles.options, shakeStyle]}>
        {challenge.options.map((option, index) => {
          const isSelected = selected === index;
          const isCorrectReveal = result === 'correct' && index === challenge.correctOptionIndex;
          const isWrongReveal = result === 'wrong' && isSelected;
          return (
            <Pressable
              key={index}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={option[lang]}
              onPress={() => {
                if (result === 'correct') {
                  return; // locked after correct answer
                }
                if (result === 'wrong') {
                  handleRetry(); // reset on new tap after wrong
                }
                setSelected(index);
                setResult('unanswered');
              }}
              style={[
                styles.option,
                isSelected && styles.optionSelected,
                isCorrectReveal && styles.optionCorrect,
                isWrongReveal && styles.optionWrong,
              ]}
            >
              <ThemedText type="small">{option[lang]}</ThemedText>
            </Pressable>
          );
        })}
      </Animated.View>
      {result === 'unanswered' && (
        <GameButton
          label={selected === null ? t('challenges.quizSelectOption') : t('challenges.quizSubmit')}
          onPress={handleSubmit}
          disabled={selected === null}
        />
      )}
      {result === 'correct' && (
        <View style={styles.celebration}>
          <PointsBurst points={challenge.points} onDone={onCelebrationDone} />
          <ThemedText type="smallBold" style={styles.correctText}>
            ✓ {t('challenges.quizCorrect')}
          </ThemedText>
        </View>
      )}
      {result === 'wrong' && (
        <ThemedText type="small" style={styles.wrongText}>
          ✗ {t('challenges.quizWrong')}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  options: {
    gap: Spacing.two,
  },
  option: {
    padding: Spacing.three,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Surface.card,
    backgroundColor: Surface.card,
  },
  optionSelected: {
    borderColor: Palette.primary,
    backgroundColor: Surface.primarySoft,
  },
  optionCorrect: {
    borderColor: Palette.success,
    backgroundColor: Surface.mintStrong,
  },
  optionWrong: {
    borderColor: Palette.danger,
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  celebration: {
    alignItems: 'center',
    gap: Spacing.one,
  },
  correctText: {
    color: Palette.success,
  },
  wrongText: {
    color: Palette.danger,
  },
});
