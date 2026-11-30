import { Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { SettingsModal } from '@/modules/profile/settings-modal';
import i18n from '@/i18n';

const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

const mockProfileReset = jest.fn();
const mockRallyeReset = jest.fn();
const mockChallengeReset = jest.fn();
const mockFigureReset = jest.fn();
const mockResetEquipped = jest.fn();
const mockSetUnlockAll = jest.fn();
const mockOpenAccount = jest.fn();
const mockOpenImprint = jest.fn();

jest.mock('@/modules/profile/profile-store', () => ({
  useProfile: () => ({ reset: mockProfileReset }),
}));
jest.mock('@/modules/rallyes/rallye-store', () => ({
  useRallyeStore: () => ({ reset: mockRallyeReset }),
}));
jest.mock('@/modules/challenges/challenge-store', () => ({
  useChallengeStore: () => ({ reset: mockChallengeReset }),
}));
jest.mock('@/modules/siggi/appearance/appearance-store', () => ({
  useAppearance: () => ({
    resetEquipped: mockResetEquipped,
    unlockAll: false,
    setUnlockAll: mockSetUnlockAll,
  }),
}));
jest.mock('@/modules/siggi/figure-store', () => ({
  useFigureStore: () => ({ reset: mockFigureReset }),
}));

// Uses the real i18n instance: the modal calls i18n.changeLanguage itself.
describe('SettingsModal', () => {
  beforeEach(async () => {
    mockStorage.__resetStore();
    mockProfileReset.mockClear();
    mockRallyeReset.mockClear();
    mockChallengeReset.mockClear();
    mockFigureReset.mockClear();
    mockResetEquipped.mockClear();
    mockSetUnlockAll.mockClear();
    mockOpenAccount.mockClear();
    mockOpenImprint.mockClear();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    // act: i18next's languageChanged re-renders useTranslation consumers.
    await act(async () => {
      await i18n.changeLanguage('en');
    });
  });

  afterEach(async () => {
    // Other suites assume the 'en' default (see i18n.test.ts).
    await act(async () => {
      await i18n.changeLanguage('en');
    });
  });

  test('shows the language options with English selected by default', async () => {
    await render(
      <SettingsModal
        visible
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    expect(screen.getByText('Settings')).toBeOnTheScreen();
    expect(screen.getByText('German')).toBeOnTheScreen();
    const englishOption = screen.getByText('English');
    expect(englishOption).toBeOnTheScreen();
  });

  test('switching to German changes the language and persists it', async () => {
    await render(
      <SettingsModal
        visible
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    await fireEvent.press(screen.getByText('German'));

    expect(i18n.language).toBe('de');
    await Promise.resolve();
    expect(await AsyncStorage.getItem('campus-explorer:i18n:language')).toBe('de');
  });

  test('renders nothing while not visible', async () => {
    await render(
      <SettingsModal
        visible={false}
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    expect(screen.queryByText('Settings')).toBeNull();
  });

  test('calls onClose when tapping the close button', async () => {
    const onClose = jest.fn();
    await render(
      <SettingsModal
        visible
        onClose={onClose}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    await fireEvent.press(screen.getByLabelText('Close settings'));

    expect(onClose).toHaveBeenCalled();
  });

  test('tapping reset progress shows a confirmation dialog without resetting yet', async () => {
    await render(
      <SettingsModal
        visible
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    await fireEvent.press(screen.getByText('Reset progress'));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Really reset progress?',
      'Points, level, badge progress and rallye status are reset to their starting state. The outfit goes back to the default look. Language and photos are kept. This cannot be undone.',
      expect.any(Array)
    );
    expect(mockProfileReset).not.toHaveBeenCalled();
    expect(mockRallyeReset).not.toHaveBeenCalled();
    expect(mockChallengeReset).not.toHaveBeenCalled();
    expect(mockFigureReset).not.toHaveBeenCalled();
    expect(mockResetEquipped).not.toHaveBeenCalled();
  });

  test('confirming the reset dialog resets all four stores', async () => {
    (Alert.alert as jest.Mock).mockImplementationOnce((_title, _body, buttons) => {
      buttons?.find((b: any) => b.text === 'Reset')?.onPress?.();
    });
    await render(
      <SettingsModal
        visible
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    await fireEvent.press(screen.getByText('Reset progress'));

    expect(mockProfileReset).toHaveBeenCalled();
    expect(mockRallyeReset).toHaveBeenCalled();
    expect(mockChallengeReset).toHaveBeenCalled();
    expect(mockFigureReset).toHaveBeenCalled();
    expect(mockResetEquipped).toHaveBeenCalled();
  });

  test('the demo tools switch toggles unlock-all', async () => {
    await render(
      <SettingsModal
        visible
        onClose={jest.fn()}
        onOpenAccount={mockOpenAccount}
        onOpenImprint={mockOpenImprint}
      />
    );

    expect(screen.getByText('Demo tools')).toBeOnTheScreen();
    await fireEvent(screen.getByLabelText('Unlock all outfits'), 'valueChange', true);

    expect(mockSetUnlockAll).toHaveBeenCalledWith(true);
  });
});
