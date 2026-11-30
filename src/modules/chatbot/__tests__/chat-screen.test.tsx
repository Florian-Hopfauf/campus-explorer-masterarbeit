import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('../gemini-service', () => ({
  geminiLlmService: { sendMessage: jest.fn() },
}));

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useLocalSearchParams: () => ({}),
}));

jest.mock('expo-router/react-navigation', () => ({
  useHeaderHeight: () => 56,
}));

import { geminiLlmService } from '../gemini-service';
import { ChatProvider } from '../chat-store';
import ChatScreen, { MAX_INPUT_CHARS } from '../chat-screen';

const mockSendMessage = geminiLlmService.sendMessage as jest.Mock;

async function renderChat() {
  await render(
    <ChatProvider>
      <ChatScreen />
    </ChatProvider>
  );
}

beforeEach(() => {
  mockSendMessage.mockReset();
});

test('limits a question to MAX_INPUT_CHARS characters', async () => {
  await renderChat();
  expect(screen.getByPlaceholderText('Type your question…').props.maxLength).toBe(
    MAX_INPUT_CHARS
  );
});

test('puts the question back into the input when Siggi fails', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockSendMessage.mockRejectedValue(new Error('offline'));
  await renderChat();

  const input = screen.getByPlaceholderText('Type your question…');
  await fireEvent.changeText(input, 'Where is the library?');
  await fireEvent.press(screen.getByLabelText('Send'));

  await waitFor(() =>
    expect(screen.getByPlaceholderText('Type your question…').props.value).toBe(
      'Where is the library?'
    )
  );
  // The unanswered question is not left behind as a bubble.
  expect(screen.queryByText('Where is the library?')).toBeNull();
  expect(screen.getByText('Open Contacts')).toBeOnTheScreen();
  warn.mockRestore();
});
