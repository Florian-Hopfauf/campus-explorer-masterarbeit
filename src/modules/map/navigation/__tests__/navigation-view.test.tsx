import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Palette } from '@/constants/theme';

import { NavigationView } from '@/modules/map/navigation/navigation-view';
import type { ManeuverStep, RouteProgress } from '@/modules/map/navigation/route-steps';

// The GL stack is emulator-verified; stub the avatar and capture its props.
jest.mock('@/modules/siggi/appearance/siggi-avatar', () => ({
  SiggiAvatar: () => null,
}));

// A getter, because DEV_BUILD is read at render time but fixed at import.
let mockDevBuild = true;
jest.mock('@/constants/dev-build', () => ({
  get DEV_BUILD() {
    return mockDevBuild;
  },
}));

const steps: ManeuverStep[] = [
  {
    instruction: 'Head north-east',
    type: 'depart',
    maneuverPoint: [8.0221, 50.8742],
    distanceMeters: 120,
    durationSeconds: 90,
  },
  {
    instruction: 'Turn left onto Adolf-Reichwein-Straße',
    type: 'turn',
    modifier: 'left',
    maneuverPoint: [8.0235, 50.8748],
    distanceMeters: 140,
    durationSeconds: 100,
  },
  {
    instruction: 'You have arrived',
    type: 'arrive',
    maneuverPoint: [8.025, 50.876],
    distanceMeters: 0,
    durationSeconds: 0,
  },
];

const enRoute: RouteProgress = {
  activeStepIndex: 1,
  distanceToNextManeuver: 42,
  remainingMeters: 182,
  remainingSeconds: 140,
  arrived: false,
  offRoute: false,
};

async function renderView(progress: RouteProgress, overrides: Record<string, unknown> = {}) {
  const onExit = jest.fn();
  const onToggle = jest.fn();
  await render(
    <NavigationView
      steps={steps}
      progress={progress}
      destinationName="Mensa"
      rerouting={false}
      simulate={{ enabled: false, onToggle, speedMultiplier: 1, onCycleSpeed: jest.fn() }}
      onExit={onExit}
      {...overrides}
    />
  );
  return { onExit, onToggle };
}

describe('NavigationView', () => {
  it('shows the active maneuver instruction while en route', async () => {
    await renderView(enRoute);
    expect(screen.getByText('Turn left onto Adolf-Reichwein-Straße')).toBeOnTheScreen();
  });

  it('exit button in the ETA bar calls onExit', async () => {
    const { onExit } = await renderView(enRoute);
    await fireEvent.press(screen.getByLabelText('Exit navigation'));
    expect(onExit).toHaveBeenCalled();
  });

  it('simulate toggle calls onToggle', async () => {
    const { onToggle } = await renderView(enRoute);
    await fireEvent.press(screen.getByLabelText('Simulate walk'));
    expect(onToggle).toHaveBeenCalled();
  });

  it('shows the off-route hint when off route', async () => {
    await renderView({ ...enRoute, offRoute: true });
    expect(screen.getByText('Back to route')).toBeOnTheScreen();
  });

  it('keeps the off-route hint out of the emergency red', async () => {
    await renderView({ ...enRoute, offRoute: true });
    const pill = StyleSheet.flatten(screen.getByTestId('nav-off-route').props.style);
    expect(pill.backgroundColor).not.toBe(Palette.danger);
  });

  it('shows the arrival card once arrived', async () => {
    await renderView({ ...enRoute, arrived: true });
    expect(screen.getByText("You've arrived!")).toBeOnTheScreen();
  });

  it('shows "Station complete!" with just the name once the check-in is done', async () => {
    await renderView({ ...enRoute, arrived: true }, { arrivalCheckIn: { status: 'completed' } });
    expect(screen.getByText('Station complete!')).toBeOnTheScreen();
    expect(screen.queryByText("You've arrived!")).toBeNull();
    expect(screen.queryByText('Completed')).toBeNull();
  });

  it('shows the 3D Siggi on the arrival card, not on the en-route banner', async () => {
    await renderView({ ...enRoute, arrived: true });
    expect(screen.getByTestId('nav-arrival-siggi')).toBeOnTheScreen();
    expect(screen.queryByText('S')).toBeNull();
  });

  it('has no Siggi avatar in the banner while en route (the map marker is the guide)', async () => {
    await renderView(enRoute);
    expect(screen.queryByTestId('nav-arrival-siggi')).toBeNull();
    expect(screen.queryByText('S')).toBeNull();
  });

  it('offers the check-in shortcut on arrival for a challenge target', async () => {
    const onCheckIn = jest.fn();
    await renderView(
      { ...enRoute, arrived: true },
      { arrivalCheckIn: { status: 'active', withinRange: true, onCheckIn } }
    );
    await fireEvent.press(screen.getByLabelText('Check in'));
    expect(onCheckIn).toHaveBeenCalled();
  });

  it('pairs a pending check-in with a small close X instead of "Done"', async () => {
    const { onExit } = await renderView(
      { ...enRoute, arrived: true },
      { arrivalCheckIn: { status: 'active', withinRange: true, onCheckIn: jest.fn() } }
    );
    expect(screen.queryByText('Done')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Exit navigation'));
    expect(onExit).toHaveBeenCalled();
  });

  it('keeps a top spacer once arrived so the arrival card stays at the bottom', async () => {
    await renderView({ ...enRoute, arrived: true });
    expect(screen.getByTestId('nav-top-spacer')).toBeOnTheScreen();
  });

  it('has no top spacer while en route — the banner occupies that slot', async () => {
    await renderView(enRoute);
    expect(screen.queryByTestId('nav-top-spacer')).toBeNull();
  });

  it('speed chip shows the current multiplier and cycles on press', async () => {
    const onCycleSpeed = jest.fn();
    await renderView(enRoute, {
      simulate: { enabled: true, onToggle: jest.fn(), speedMultiplier: 2, onCycleSpeed },
    });

    expect(screen.getByText('2×')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Simulation speed'));
    expect(onCycleSpeed).toHaveBeenCalled();
  });

  it('hides the speed chip while the simulation is off', async () => {
    await renderView(enRoute, {
      simulate: {
        enabled: false,
        onToggle: jest.fn(),
        speedMultiplier: 1,
        onCycleSpeed: jest.fn(),
      },
    });

    expect(screen.queryByLabelText('Simulation speed')).toBeNull();
  });

  it('shows no simulation controls in a release build (DEV_BUILD off)', async () => {
    mockDevBuild = false;
    try {
      await renderView(enRoute);
      expect(screen.queryByLabelText('Simulate walk')).toBeNull();
    } finally {
      mockDevBuild = true;
    }
  });

  // ── Arrival quiz ──────────────────────────────────────────────────────
  const quizChallenge = {
    id: 'knowledge-library-floors',
    type: 'knowledge' as const,
    poiId: 'us-library',
    title: { de: 'Bibliothekswissen', en: 'Library knowledge' },
    description: { de: '…', en: '…' },
    question: { de: 'Wie viele Stockwerke?', en: 'How many floors?' },
    options: [
      { de: '2', en: '2' },
      { de: '3', en: '3' },
    ],
    correctOptionIndex: 1,
    points: 15,
  };

  it('holds the arrival quiz back while a check-in is still pending', async () => {
    await renderView(
      { ...enRoute, arrived: true },
      {
        arrivalCheckIn: { status: 'active', withinRange: true, onCheckIn: jest.fn() },
        arrivalQuiz: { challenge: quizChallenge, onComplete: jest.fn() },
      }
    );

    expect(screen.queryByText('How many floors?')).toBeNull();
  });

  it('shows the arrival quiz once the check-in is done', async () => {
    await renderView(
      { ...enRoute, arrived: true },
      {
        arrivalCheckIn: { status: 'completed' },
        arrivalQuiz: { challenge: quizChallenge, onComplete: jest.fn() },
      }
    );

    expect(screen.getByText('How many floors?')).toBeOnTheScreen();
  });

  it('shows the arrival quiz at a place with no check-in of its own', async () => {
    await renderView(
      { ...enRoute, arrived: true },
      { arrivalQuiz: { challenge: quizChallenge, onComplete: jest.fn() } }
    );

    expect(screen.getByText('How many floors?')).toBeOnTheScreen();
  });

  it('answering correctly reports completion to the caller', async () => {
    const onComplete = jest.fn();
    await renderView(
      { ...enRoute, arrived: true },
      {
        arrivalCheckIn: { status: 'completed' },
        arrivalQuiz: { challenge: quizChallenge, onComplete },
      }
    );

    await fireEvent.press(screen.getByLabelText('3'));
    await fireEvent.press(screen.getByText('Submit answer'));

    expect(onComplete).toHaveBeenCalled();
  });

  it('renders no quiz when the place has no open question', async () => {
    await renderView({ ...enRoute, arrived: true }, { arrivalCheckIn: { status: 'completed' } });

    expect(screen.queryByText('How many floors?')).toBeNull();
  });
});

describe('NavigationView next station', () => {
  const arrived = { ...enRoute, arrived: true };
  const nextStation = (overrides: Record<string, unknown> = {}) => ({
    task: 'Find: Mensa',
    distance: '200 m',
    loading: false,
    onContinue: jest.fn(),
    ...overrides,
  });

  it('shows the next task with its distance and continues on tap', async () => {
    const next = nextStation();
    await renderView(arrived, { arrivalCheckIn: { status: 'completed' }, nextStation: next });
    expect(screen.queryByText('Up next')).toBeNull();
    expect(screen.getByText('Find: Mensa · 200 m')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Continue to next station'));
    expect(next.onContinue).toHaveBeenCalledTimes(1);
  });

  it('"Later" replaces "Done" and ends navigation', async () => {
    const { onExit } = await renderView(arrived, { nextStation: nextStation() });
    expect(screen.queryByText('Done')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Later'));
    expect(onExit).toHaveBeenCalled();
  });

  it('without a next station shows only "Done"', async () => {
    await renderView(arrived);
    expect(screen.getByText('Done')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Continue to next station')).toBeNull();
  });

  it('shows whose turn it is in a group rallye', async () => {
    await renderView(arrived, { nextStation: nextStation({ turnName: 'Alex' }) });
    expect(screen.getByText("Alex's turn")).toBeOnTheScreen();
  });

  it('shows the loading text while the route is fetched and ignores taps', async () => {
    const next = nextStation({ loading: true });
    await renderView(arrived, { nextStation: next });
    await fireEvent.press(screen.getByLabelText('Calculating route…'));
    expect(next.onContinue).not.toHaveBeenCalled();
  });

  it('a placeless next task leads to the tours tab, without a distance', async () => {
    await renderView(arrived, {
      nextStation: nextStation({ task: 'Answer a quiz question', distance: undefined, placeless: true }),
    });
    expect(screen.getByText('Answer a quiz question')).toBeOnTheScreen();
    expect(screen.getByLabelText('Go to next task')).toBeOnTheScreen();
  });
});
