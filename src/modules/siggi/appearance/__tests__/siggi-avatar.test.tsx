import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ProfileProvider } from '@/modules/profile/profile-store';
import { ChallengeProvider } from '@/modules/challenges/challenge-store';
import { FigureProvider } from '@/modules/siggi/figure-store';
import { RallyeProvider } from '@/modules/rallyes/rallye-store';
import { AppearanceProvider } from '../appearance-store';
import { SiggiAvatar } from '../siggi-avatar';

// No GL context under jest; only the 2D fallback is tested.
jest.mock('../siggi-model', () => ({ SiggiModel: () => null }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <ProfileProvider>
    <ChallengeProvider>
      <FigureProvider>
        <RallyeProvider>
          <AppearanceProvider>{children}</AppearanceProvider>
        </RallyeProvider>
      </FigureProvider>
    </ChallengeProvider>
  </ProfileProvider>
);

it('renders the 2D emoji fallback when forced', async () => {
  const { getByText } = await render(<SiggiAvatar size={64} forceFallback />, { wrapper });
  expect(getByText('🎓')).toBeTruthy(); // default avatar preset emoji
});
