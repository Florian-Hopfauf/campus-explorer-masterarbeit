import React from 'react';
import { Alert } from 'react-native';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { GroupSetupModal } from '../group-setup-modal';
import { Rallye } from '@/data/rallyes';

// Render Modal children synchronously.
jest.mock('react-native/Libraries/Modal/Modal', () => {
  const { View } = require('react-native');
  return {
    default: ({ children, visible }: any) => {
      if (!visible) return null;
      return <View testID="mock-modal">{children}</View>;
    },
    __esModule: true,
  };
});

const mockRallye: Rallye = {
  id: 'campus-tour',
  title: {
    de: 'Campus-Tour',
    en: 'Campus Tour',
  },
  description: {
    de: 'Die Universität Siegen...',
    en: 'The University of Siegen...',
  },
  challengeIds: ['find-campus-ar', 'find-mensa'],
  rewardPoints: 100,
  isGroupAllowed: true,
};

const mockStartRallye = jest.fn();
const mockStartGroupRallye = jest.fn();

let mockActiveRallyeId: string | null = null;

jest.mock('../rallye-store', () => ({
  SELF_MEMBER: '@self',
  useRallyeStore: () => ({
    activeRallyeId: mockActiveRallyeId,
    startRallye: mockStartRallye,
    startGroupRallye: mockStartGroupRallye,
  }),
}));

jest.spyOn(Alert, 'alert').mockImplementation(() => {});

describe('GroupSetupModal', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockActiveRallyeId = null;
  });

  it('renders correctly when visible', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Start group rallye')).toBeOnTheScreen();
    expect(screen.getByText('Campus Tour')).toBeOnTheScreen();

    expect(screen.getByRole('button', { name: 'Start solo' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start as group' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Add member' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeOnTheScreen();

    // The player is always shown as an implicit member, never typed in.
    expect(screen.getByText('You')).toBeOnTheScreen();
  });

  it('calls startRallye and onClose when starting solo', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start solo' }));
    });

    expect(mockStartRallye).toHaveBeenCalledWith(mockRallye.id);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('allows adding and removing group members', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    const input = screen.getByPlaceholderText('Enter name');
    const addButton = screen.getByRole('button', { name: 'Add member' });

    await act(async () => {
      fireEvent.changeText(input, 'Alice');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    expect(screen.getByText('Alice')).toBeOnTheScreen();

    await act(async () => {
      fireEvent.changeText(input, 'Bob');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    expect(screen.getByText('Bob')).toBeOnTheScreen();

    const removeAliceButton = screen.getByLabelText('Remove Alice');
    await act(async () => {
      fireEvent.press(removeAliceButton);
    });

    expect(screen.queryByText('Alice')).toBeNull();
    expect(screen.getByText('Bob')).toBeOnTheScreen();
  });

  it('alerts if trying to start group rallye with no additional members', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    // The player alone isn't a group: try to start with no one else added.
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start as group' }));
    });

    expect(Alert.alert).toHaveBeenCalledWith('Add at least one more member.');
    expect(mockStartGroupRallye).not.toHaveBeenCalled();
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it('starts group rallye with the player implicit plus one added member', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    const input = screen.getByPlaceholderText('Enter name');
    const addButton = screen.getByRole('button', { name: 'Add member' });

    // A group of two is the player (implicit) + one typed name.
    await act(async () => {
      fireEvent.changeText(input, 'Alice');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start as group' }));
    });

    expect(mockStartGroupRallye).toHaveBeenCalledWith(mockRallye.id, ['@self', 'Alice']);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('starts group rallye and closes when more members are added', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    const input = screen.getByPlaceholderText('Enter name');
    const addButton = screen.getByRole('button', { name: 'Add member' });

    await act(async () => {
      fireEvent.changeText(input, 'Alice');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    await act(async () => {
      fireEvent.changeText(input, 'Bob');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start as group' }));
    });

    expect(mockStartGroupRallye).toHaveBeenCalledWith(mockRallye.id, ['@self', 'Alice', 'Bob']);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('calls onClose when tapping cancel', async () => {
    await render(
      <GroupSetupModal
        visible={true}
        rallye={mockRallye}
        onClose={mockOnClose}
      />
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    });
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('confirms before switching from a different active rallye when starting solo', async () => {
    mockActiveRallyeId = 'other-rallye';
    await render(
      <GroupSetupModal visible={true} rallye={mockRallye} onClose={mockOnClose} />
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start solo' }));
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Switch rallye?',
      'Starting this rallye will abandon your current one. Continue?',
      expect.any(Array)
    );
    expect(mockStartRallye).not.toHaveBeenCalled();
  });

  it('starts solo after confirming the switch', async () => {
    mockActiveRallyeId = 'other-rallye';
    (Alert.alert as jest.Mock).mockImplementationOnce((_title, _body, buttons) => {
      buttons?.find((b: any) => b.text === 'Switch')?.onPress?.();
    });

    await render(
      <GroupSetupModal visible={true} rallye={mockRallye} onClose={mockOnClose} />
    );

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start solo' }));
    });

    expect(mockStartRallye).toHaveBeenCalledWith(mockRallye.id);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('confirms before switching from a different active rallye when starting as a group', async () => {
    mockActiveRallyeId = 'other-rallye';
    await render(
      <GroupSetupModal visible={true} rallye={mockRallye} onClose={mockOnClose} />
    );

    const input = screen.getByPlaceholderText('Enter name');
    const addButton = screen.getByRole('button', { name: 'Add member' });
    await act(async () => {
      fireEvent.changeText(input, 'Alice');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });
    await act(async () => {
      fireEvent.changeText(input, 'Bob');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start as group' }));
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Switch rallye?',
      'Starting this rallye will abandon your current one. Continue?',
      expect.any(Array)
    );
    expect(mockStartGroupRallye).not.toHaveBeenCalled();
  });

  it('starts group rallye after confirming the switch', async () => {
    mockActiveRallyeId = 'other-rallye';
    (Alert.alert as jest.Mock).mockImplementationOnce((_title, _body, buttons) => {
      buttons?.find((b: any) => b.text === 'Switch')?.onPress?.();
    });

    await render(
      <GroupSetupModal visible={true} rallye={mockRallye} onClose={mockOnClose} />
    );

    const input = screen.getByPlaceholderText('Enter name');
    const addButton = screen.getByRole('button', { name: 'Add member' });
    await act(async () => {
      fireEvent.changeText(input, 'Alice');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });
    await act(async () => {
      fireEvent.changeText(input, 'Bob');
    });
    await act(async () => {
      fireEvent.press(addButton);
    });

    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Start as group' }));
    });

    expect(mockStartGroupRallye).toHaveBeenCalledWith(mockRallye.id, ['@self', 'Alice', 'Bob']);
    expect(mockOnClose).toHaveBeenCalled();
  });
});
