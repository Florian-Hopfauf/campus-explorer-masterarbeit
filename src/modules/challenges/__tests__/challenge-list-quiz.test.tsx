import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { challenges, type KnowledgeChallenge } from '@/data/challenges';
import { ChallengeProvider } from '@/modules/challenges/challenge-store';
import { ChallengeList } from '@/modules/challenges/challenge-list';
import { FigureProvider } from '@/modules/siggi/figure-store';

// A correct answer completes the challenge in the same render; the feedback
// must survive that, so this runs the real ChallengeProvider.

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

// No rallye runs in these tests.
jest.mock('@/modules/rallyes/rallye-store', () => ({
  useRallyeStore: () => ({ isChallengeLocked: () => false }),
}));

jest.mock('../../profile/profile-store', () => ({
  useProfile: () => ({ addPoints: jest.fn() }),
}));

const quiz = challenges.find(
  (c): c is KnowledgeChallenge => c.id === 'knowledge-uni-founding' && c.type === 'knowledge'
)!;

beforeEach(() => {
  mockStorage.__resetStore();
});

test('keeps the quiz feedback visible after a correct answer in the list', async () => {
  await render(
    <ChallengeProvider>
      <FigureProvider>
        <ChallengeList />
      </FigureProvider>
    </ChallengeProvider>
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  const card = () => screen.getByTestId(`challenge-card-${quiz.id}`);
  await fireEvent.press(within(card()).getByText('Accept'));
  await fireEvent.press(
    within(card()).getByLabelText(quiz.options[quiz.correctOptionIndex].en)
  );
  await fireEvent.press(within(card()).getByText('Submit answer'));

  expect(within(card()).getByText('✓ Correct! Points awarded.')).toBeOnTheScreen();
  expect(within(card()).getByText(`+${quiz.points} ⭐`)).toBeOnTheScreen();

  // Once the burst has played out, the card settles into its completed state.
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
  });
  expect(within(card()).queryByText('✓ Correct! Points awarded.')).toBeNull();
  expect(within(card()).getByText('⭐ Completed')).toBeOnTheScreen();
});
