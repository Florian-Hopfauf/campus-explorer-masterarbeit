import { fireEvent, render, screen } from '@testing-library/react-native';

import { siggiFigures } from '@/data/siggi-figures';

import { gridSize } from '../collection-layout';
import { SiggiCollectionRow } from '../siggi-collection-row';

// No GL context under jest.
jest.mock('../siggi-collection-canvas', () => ({ SiggiCollectionCanvas: () => null }));

const t = (key: string) =>
  key === 'siggi.collection.unknownName'
    ? '???'
    : key === 'siggi.collection.caught'
      ? 'Caught'
      : 'Not found yet';

function renderRow(collectedIds: string[]) {
  return render(
    <SiggiCollectionRow
      figures={siggiFigures}
      collectedIds={collectedIds}
      lang="en"
      t={t}
    />
  );
}

test('shows every figure, caught by name and uncaught as "???"', async () => {
  await renderRow([siggiFigures[0].id]);

  expect(screen.getByText(siggiFigures[0].name.en)).toBeOnTheScreen();
  expect(screen.getAllByText('???')).toHaveLength(siggiFigures.length - 1);
  expect(screen.getByTestId(`siggi-collection-tile-${siggiFigures[1].id}`)).toBeOnTheScreen();
});

test('forwards a tap on a caught figure to onSelectFigure', async () => {
  const onSelectFigure = jest.fn();
  await render(
    <SiggiCollectionRow
      figures={siggiFigures}
      collectedIds={[siggiFigures[0].id]}
      lang="en"
      t={t}
      onSelectFigure={onSelectFigure}
    />
  );
  await fireEvent.press(screen.getByTestId(`siggi-collection-tile-${siggiFigures[0].id}`));

  expect(onSelectFigure).toHaveBeenCalledWith(siggiFigures[0]);
});

test('keeps the caught state available to screen readers', async () => {
  await renderRow([siggiFigures[0].id]);

  expect(screen.getByLabelText(`${siggiFigures[0].name.en}, Caught`)).toBeOnTheScreen();
  // No "???" read aloud for uncaught figures: the state alone says it.
  expect(screen.getAllByLabelText('Not found yet')).toHaveLength(
    siggiFigures.length - 1
  );
});

test('lays the figures out as one row', () => {
  const size = gridSize(siggiFigures.length, siggiFigures.length);

  expect(size.rows).toBe(1);
  expect(size.columns).toBe(siggiFigures.length);
});
