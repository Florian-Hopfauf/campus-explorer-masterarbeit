import { fireEvent, render, screen } from '@testing-library/react-native';

import { siggiFigures } from '@/data/siggi-figures';
import { SiggiCollectionModal } from '../siggi-collection-modal';

// No GL context under jest.
jest.mock('../siggi-collection-canvas', () => ({ SiggiCollectionCanvas: () => null }));

const t = (key: string, options?: Record<string, unknown>) => {
  const strings: Record<string, string> = {
    'siggi.collection.title': 'Siggi Collection',
    'siggi.collection.close': 'Close Siggi collection',
    'siggi.collection.caught': 'Caught',
    'siggi.collection.missing': 'Not found yet',
    'siggi.collection.unknownName': '???',
    'siggi.collection.empty': 'Find hidden Siggi figures around campus in AR to fill this collection.',
  };
  if (key === 'siggi.collection.progress') {
    return `${options?.done} of ${options?.total} caught`;
  }
  return strings[key] ?? key;
};

test('renders one tile per figure', async () => {
  await render(
    <SiggiCollectionModal
      visible
      figures={siggiFigures}
      collectedIds={[]}
      lang="en"
      t={t}
      onClose={jest.fn()}
    />
  );

  for (const figure of siggiFigures) {
    expect(screen.getByTestId(`siggi-collection-tile-${figure.id}`)).toBeTruthy();
  }
});

test('shows the real name for a caught figure and "???" for an uncaught one', async () => {
  const [first, second] = siggiFigures;
  await render(
    <SiggiCollectionModal
      visible
      figures={siggiFigures}
      collectedIds={[first.id]}
      lang="en"
      t={t}
      onClose={jest.fn()}
    />
  );

  expect(screen.getByText(first.name.en)).toBeOnTheScreen();
  expect(screen.queryByText(second.name.en)).toBeNull();
  expect(screen.getAllByText('???').length).toBe(siggiFigures.length - 1);
});

test('shows a done/total progress line', async () => {
  await render(
    <SiggiCollectionModal
      visible
      figures={siggiFigures}
      collectedIds={[siggiFigures[0].id, siggiFigures[1].id]}
      lang="en"
      t={t}
      onClose={jest.fn()}
    />
  );

  expect(screen.getByText(`2 of ${siggiFigures.length} caught`)).toBeOnTheScreen();
});

test('calls onClose from the close button', async () => {
  const onClose = jest.fn();
  await render(
    <SiggiCollectionModal
      visible
      figures={siggiFigures}
      collectedIds={[]}
      lang="en"
      t={t}
      onClose={onClose}
    />
  );

  await fireEvent.press(screen.getByLabelText('Close Siggi collection'));

  expect(onClose).toHaveBeenCalled();
});

test('renders nothing when not visible', async () => {
  const { toJSON } = await render(
    <SiggiCollectionModal
      visible={false}
      figures={siggiFigures}
      collectedIds={[]}
      lang="en"
      t={t}
      onClose={jest.fn()}
    />
  );

  expect(toJSON()).toBeNull();
});

jest.mock('../../appearance/siggi-model', () => ({
  SiggiModel: ({ accessibilityLabel }: { accessibilityLabel?: string }) => {
    const { Text } = require('react-native');
    return <Text testID="detail-model">{accessibilityLabel}</Text>;
  },
}));

describe('figure detail view', () => {
  const [first, second] = siggiFigures;
  const setup = (onClose = jest.fn()) =>
    render(
      <SiggiCollectionModal
        visible
        figures={siggiFigures}
        collectedIds={[first.id]}
        lang="en"
        t={t}
        onClose={onClose}
      />
    );

  test('tapping a caught figure shows it large with its name, grid hidden', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${first.id}`));

    expect(screen.getByTestId('siggi-collection-detail')).toBeTruthy();
    expect(screen.getByTestId('detail-model')).toHaveTextContent(first.name.en);
    expect(screen.queryByTestId(`siggi-collection-tile-${second.id}`)).toBeNull();
  });

  test('initialFigureId opens straight in that figure, back returns to the grid', async () => {
    await render(
      <SiggiCollectionModal
        visible
        figures={siggiFigures}
        collectedIds={[first.id]}
        lang="en"
        t={t}
        onClose={jest.fn()}
        initialFigureId={first.id}
      />
    );
    expect(screen.getByTestId('siggi-collection-detail')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('siggi.collection.back'));
    expect(screen.getByTestId(`siggi-collection-tile-${second.id}`)).toBeTruthy();
  });

  test('uncaught figures are not openable', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${second.id}`));

    expect(screen.queryByTestId('siggi-collection-detail')).toBeNull();
  });

  test('back returns to the grid', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${first.id}`));
    await fireEvent.press(screen.getByLabelText('siggi.collection.back'));

    expect(screen.queryByTestId('siggi-collection-detail')).toBeNull();
    expect(screen.getByTestId(`siggi-collection-tile-${second.id}`)).toBeTruthy();
  });

  test('close from the detail view calls onClose', async () => {
    const onClose = jest.fn();
    await setup(onClose);
    await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${first.id}`));
    await fireEvent.press(screen.getByLabelText('Close Siggi collection'));

    expect(onClose).toHaveBeenCalled();
  });
});
