import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import ChallengesScreen from '../challenges-screen';
import { FigureProvider } from '@/modules/siggi/figure-store';

let mockStatusMap: Record<string, string> = {};
const mockAccept = jest.fn();
const mockDecline = jest.fn();
const mockComplete = jest.fn();
const mockAddPoints = jest.fn();

jest.mock('../challenge-store', () => ({
  useChallengeStore: () => ({
    statusFor: (id: string) => mockStatusMap[id] || 'available',
    startedAtFor: (id: string) => undefined,
    accept: mockAccept,
    acceptTimed: jest.fn(),
    decline: mockDecline,
    complete: mockComplete,
  }),
}));

// No rallye runs in these tests.
jest.mock('@/modules/rallyes/rallye-store', () => ({
  useRallyeStore: () => ({ isChallengeLocked: () => false }),
}));

jest.mock('@/modules/profile/profile-store', () => ({
  useProfile: () => ({
    addPoints: mockAddPoints,
  }),
}));

jest.mock('@/data/challenges', () => ({
  challenges: [
    {
      id: 'find-campus-ar',
      type: 'find-place',
      poiId: 'poi-1',
      points: 10,
      title: { de: 'Finde den Campus', en: 'Find the campus' },
      description: { de: '...', en: 'Go find it.' },
    },
    {
      id: 'quiz-1',
      type: 'knowledge',
      points: 15,
      title: { de: 'Wissensfrage', en: 'Knowledge question' },
      description: { de: '...', en: 'Answer the question.' },
      question: { de: 'Frage?', en: 'Question?' },
      options: [
        { de: 'A', en: 'A' },
        { de: 'B', en: 'B' },
      ],
      correctOptionIndex: 1,
    },
  ],
}));

// ChallengeList reads useFigureStore, so wrap in FigureProvider.
function renderScreen() {
  return render(
    <FigureProvider>
      <ChallengesScreen />
    </FigureProvider>
  );
}

describe('ChallengesScreen', () => {
  beforeEach(() => {
    mockStatusMap = {};
    jest.clearAllMocks();
  });

  it('shows accept/decline for an available challenge and wires them up', async () => {
    await renderScreen();

    expect(screen.getByText('Find the campus')).toBeOnTheScreen();

    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: 'Accept' })[0]);
    });
    expect(mockAccept).toHaveBeenCalledWith('find-campus-ar');

    await act(async () => {
      fireEvent.press(screen.getAllByRole('button', { name: 'Decline' })[0]);
    });
    expect(mockDecline).toHaveBeenCalledWith('find-campus-ar');
  });

  it('shows the active hint for an active find-place challenge', async () => {
    mockStatusMap['find-campus-ar'] = 'active';
    await renderScreen();

    expect(
      screen.getByText('Active — go check in at the location on the map.')
    ).toBeOnTheScreen();
  });

  it('shows the quiz for an active knowledge challenge and completes it on a correct answer', async () => {
    mockStatusMap['quiz-1'] = 'active';
    await renderScreen();

    expect(screen.getByText('Question?')).toBeOnTheScreen();

    await act(async () => {
      fireEvent.press(screen.getByText('B'));
    });
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Submit answer' }));
    });

    expect(mockComplete).toHaveBeenCalledWith('quiz-1');
    expect(mockAddPoints).toHaveBeenCalledWith(15);
  });

  it('shows completed state without action buttons', async () => {
    mockStatusMap['find-campus-ar'] = 'completed';
    mockStatusMap['quiz-1'] = 'completed';
    await renderScreen();

    expect(screen.getAllByText('⭐ Completed')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  });

  it('shows declined state without action buttons', async () => {
    mockStatusMap['find-campus-ar'] = 'declined';
    mockStatusMap['quiz-1'] = 'declined';
    await renderScreen();

    expect(screen.getAllByText('Declined')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  });
});

