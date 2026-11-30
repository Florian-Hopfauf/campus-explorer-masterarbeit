import { fireEvent, render, screen } from '@testing-library/react-native';

import { BadgeGalleryModal } from '@/modules/profile/badge-gallery-modal';
import type { Badge } from '@/modules/profile/badges';

const badges: Badge[] = [
  {
    id: 'earned-one',
    icon: '🏅',
    title: { de: 'Verdient', en: 'Earned One' },
    description: { de: '…', en: '…' },
    earned: true,
  },
  {
    id: 'locked-one',
    icon: '🧭',
    title: { de: 'Gesperrt', en: 'Locked One' },
    description: { de: '…', en: '…' },
    earned: false,
  },
];

const t = (key: string) => key;

// RNTL 14: render is async; awaiting it here is what makes `screen` populated.
async function renderGallery(overrides: Record<string, unknown> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  await render(
    <BadgeGalleryModal
      visible
      badges={badges}
      lang="en"
      t={t}
      onSelect={onSelect}
      onClose={onClose}
      {...overrides}
    />
  );
  return { onSelect, onClose };
}

test('shows earned and locked badges alike', async () => {
  await renderGallery();

  expect(screen.getByText('Earned One')).toBeOnTheScreen();
  expect(screen.getByText('Locked One')).toBeOnTheScreen();
});

test('tapping a badge reports it to the caller', async () => {
  const { onSelect } = await renderGallery();

  await fireEvent.press(screen.getByLabelText('Locked One, profile.badgeLocked'));

  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'locked-one' }));
});

test('renders nothing while not visible', async () => {
  await renderGallery({ visible: false });

  expect(screen.queryByText('Earned One')).toBeNull();
});

test('labels each badge with its earned or locked status', async () => {
  await renderGallery();

  expect(screen.getByLabelText('Earned One, profile.badgeEarned')).toBeOnTheScreen();
  expect(screen.getByLabelText('Locked One, profile.badgeLocked')).toBeOnTheScreen();
});
