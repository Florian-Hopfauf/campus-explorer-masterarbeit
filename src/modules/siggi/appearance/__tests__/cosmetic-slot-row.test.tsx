import { render, fireEvent } from '@testing-library/react-native';

import { rallyes } from '@/data/rallyes';
import type { Progress } from '@/data/siggi-cosmetics';
import { CosmeticSlotRow } from '../cosmetic-slot-row';

// Real i18n at the 'en' locale.
const base: Progress = { points: 0, level: 1, figuresCollected: 0, completedRallyeIds: [] };

it('fires onSelect with the item id when an unlocked item is tapped', async () => {
  const onSelect = jest.fn();
  const { getByLabelText } = await render(
    <CosmeticSlotRow slot="shirt" progress={base} equippedId="shirt-plain" onSelect={onSelect} />
  );
  fireEvent.press(getByLabelText('Plain Shirt'));
  expect(onSelect).toHaveBeenCalledWith('shirt-plain');
});

it('does not fire onSelect for a locked item', async () => {
  const onSelect = jest.fn();
  const { getByLabelText } = await render(
    <CosmeticSlotRow slot="hat" progress={base} equippedId={null} onSelect={onSelect} />
  );
  fireEvent.press(getByLabelText('Top Hat')); // locked (needs 5 figures)
  expect(onSelect).not.toHaveBeenCalled();
});

it('names the specific rallye a locked item needs', async () => {
  const campusTour = rallyes.find((r) => r.id === 'campus-tour')!;
  const { getByLabelText, findByText } = await render(
    <CosmeticSlotRow slot="glasses" progress={base} equippedId={null} onSelect={jest.fn()} />
  );
  const tile = getByLabelText('Classic Glasses'); // needs the campus-tour rallye
  expect(tile.props.accessibilityHint).toContain(campusTour.title.en);
  await fireEvent.press(tile);
  expect(await findByText(`Finish the rallye “${campusTour.title.en}”`)).toBeTruthy();
});
