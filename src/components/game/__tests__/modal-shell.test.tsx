import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ModalShell } from '@/components/game/modal-shell';

test('shows no emergency button inside the dialog', async () => {
  await render(
    <ModalShell visible onClose={jest.fn()}>
      <Text>Dialog body</Text>
    </ModalShell>
  );

  expect(screen.queryByLabelText('Emergency call')).toBeNull();
});

test('labels the backdrop as a close control and closes on tap', async () => {
  const onClose = jest.fn();
  await render(
    <ModalShell visible onClose={onClose}>
      <Text>Dialog body</Text>
    </ModalShell>
  );

  await fireEvent.press(screen.getByLabelText('Close dialog'));

  expect(onClose).toHaveBeenCalledTimes(1);
});

test('does not close when the dialog content is tapped', async () => {
  const onClose = jest.fn();
  await render(
    <ModalShell visible onClose={onClose}>
      <Text>Dialog body</Text>
    </ModalShell>
  );

  await fireEvent.press(screen.getByText('Dialog body'));

  expect(onClose).not.toHaveBeenCalled();
});
