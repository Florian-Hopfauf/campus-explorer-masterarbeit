import { render, screen } from '@testing-library/react-native';

import { AccountModal } from '@/modules/profile/account-modal';
import { ProfileProvider } from '@/modules/profile/profile-store';

test('limits the length of the display name input', async () => {
  await render(
    <ProfileProvider>
      <AccountModal visible onClose={jest.fn()} />
    </ProfileProvider>
  );

  expect(screen.getByPlaceholderText('Your name').props.maxLength).toBe(40);
});
