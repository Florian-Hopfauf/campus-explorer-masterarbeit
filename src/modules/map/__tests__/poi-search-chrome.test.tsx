import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { campusPois } from '@/data/campus-pois';
import { PoiSearch } from '@/modules/map/poi-search';

test('renders the filter slot next to the chips', async () => {
  await render(
    <PoiSearch pois={campusPois} onSelect={jest.fn()} filterSlot={<Text>FILTER</Text>} />
  );

  expect(screen.getByText('FILTER')).toBeOnTheScreen();
});

test('keeps the filter slot mounted while a query hides the chips', async () => {
  await render(
    <PoiSearch pois={campusPois} onSelect={jest.fn()} filterSlot={<Text>FILTER</Text>} />
  );

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'Mensa');

  expect(screen.getByText('FILTER')).toBeOnTheScreen();
});

// "Nikolaikirche" matches both a POI name and a challenge title.
test('groups places and challenges under headings', async () => {
  await render(
    <PoiSearch pois={campusPois} onSelect={jest.fn()} onSelectChallenge={jest.fn()} />
  );

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'nikolaikirche');

  expect(screen.getByText('Places')).toBeOnTheScreen();
  expect(screen.getByText('Challenges')).toBeOnTheScreen();
});

test('shows only the challenge section when no place matches', async () => {
  await render(
    <PoiSearch pois={campusPois} onSelect={jest.fn()} onSelectChallenge={jest.fn()} />
  );

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'canteen');

  expect(screen.getByText('Challenges')).toBeOnTheScreen();
  expect(screen.queryByText('Places')).toBeNull();
});

test('reports a tapped challenge to the caller', async () => {
  const onSelectChallenge = jest.fn();
  await render(
    <PoiSearch pois={campusPois} onSelect={jest.fn()} onSelectChallenge={onSelectChallenge} />
  );

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'canteen');
  await fireEvent.press(screen.getByText('Find the canteen'));

  expect(onSelectChallenge).toHaveBeenCalledWith(expect.objectContaining({ id: 'find-mensa' }));
});

test('offers the Siggi handoff only when nothing was found', async () => {
  const onAskSiggi = jest.fn();
  await render(
    <PoiSearch
      pois={campusPois}
      onSelect={jest.fn()}
      onSelectChallenge={jest.fn()}
      onAskSiggi={onAskSiggi}
    />
  );

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'mensa');
  expect(screen.queryByText(/Ask Siggi/)).toBeNull();

  await fireEvent.changeText(
    screen.getByLabelText('Search campus places'),
    'when does the mensa close'
  );
  await fireEvent.press(screen.getByText(/Ask Siggi/));

  expect(onAskSiggi).toHaveBeenCalledWith('when does the mensa close');
});

test('shows no Siggi row when the caller offers no handler', async () => {
  await render(<PoiSearch pois={campusPois} onSelect={jest.fn()} />);

  await fireEvent.changeText(screen.getByLabelText('Search campus places'), 'zzzznothing');

  expect(screen.getByText('Nothing found')).toBeOnTheScreen();
  expect(screen.queryByText(/Ask Siggi/)).toBeNull();
});
