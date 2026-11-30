import { fireEvent, render, screen } from '@testing-library/react-native';

import { ModalCloseButton } from '@/components/game/modal-close-button';

test('has a 48 dp touch target and closes on press', async () => {
  const onPress = jest.fn();
  await render(<ModalCloseButton onPress={onPress} accessibilityLabel="Close" />);

  const button = screen.getByLabelText('Close');
  expect(button.props.hitSlop).toBe(12);

  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});
