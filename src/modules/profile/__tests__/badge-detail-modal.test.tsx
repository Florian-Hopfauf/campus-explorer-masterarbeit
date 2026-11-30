import { fireEvent, render, screen } from '@testing-library/react-native';

import { BadgeDetailModal } from '@/modules/profile/badge-detail-modal';
import type { Badge, BadgeState } from '@/modules/profile/badges';
import i18n from '@/i18n';

const t = i18n.t.bind(i18n) as (key: string, options?: Record<string, unknown>) => string;

const state: BadgeState = {
  completedChallengeIds: [],
  completedRallyes: [],
  completedGroupRallyes: [],
  points: 0,
  collectedFigureIds: [],
};

const earned: Badge = {
  id: 'first-challenge',
  icon: '🏅',
  title: { de: 'Erste Schritte', en: 'First Steps' },
  description: { de: 'Erste Challenge geschafft.', en: 'Completed your first challenge.' },
  earned: true,
};

test('shows an earned badge calmly: title, description, earned state, no celebration', async () => {
  await render(
    <BadgeDetailModal badge={earned} state={state} lang="en" t={t} onClose={jest.fn()} />
  );

  expect(screen.getByText('First Steps')).toBeOnTheScreen();
  expect(screen.getByText('Completed your first challenge.')).toBeOnTheScreen();
  expect(screen.getByText('Earned')).toBeOnTheScreen();
  expect(screen.queryByText('Badge unlocked!')).toBeNull();
});

test('closes the earned badge view from its close button', async () => {
  const onClose = jest.fn();
  await render(
    <BadgeDetailModal badge={earned} state={state} lang="en" t={t} onClose={onClose} />
  );

  await fireEvent.press(screen.getByLabelText('Close badge details'));

  expect(onClose).toHaveBeenCalled();
});

test('shows requirement and progress for a locked badge', async () => {
  await render(
    <BadgeDetailModal
      badge={{ ...earned, earned: false }}
      state={state}
      lang="en"
      t={t}
      onClose={jest.fn()}
    />
  );

  expect(screen.getByText('First Steps')).toBeOnTheScreen();
  expect(screen.getByText('0/1 done')).toBeOnTheScreen();
});
