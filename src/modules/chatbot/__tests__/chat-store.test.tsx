import { act, renderHook } from '@testing-library/react-native';

jest.mock('../gemini-service', () => ({
  geminiLlmService: { sendMessage: jest.fn() },
}));

import { geminiLlmService } from '../gemini-service';
import { ChatProvider, useChatStore } from '../chat-store';
import { MAX_HISTORY_MESSAGES } from '../llm-service';

const mockSendMessage = geminiLlmService.sendMessage as jest.Mock;

beforeEach(() => {
  mockSendMessage.mockReset();
});

describe('useChatStore', () => {
  it('starts with an empty conversation', async () => {
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });
    expect(result.current.messages).toEqual([]);
    expect(result.current.isSending).toBe(false);
    expect(result.current.hasError).toBe(false);
  });

  it('appends the user message immediately and the model reply once it resolves', async () => {
    mockSendMessage.mockResolvedValue('Hi! How can I help?');
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });

    await act(async () => {
      await result.current.sendMessage('Hello');
    });

    expect(result.current.messages).toEqual([
      { role: 'user', text: 'Hello' },
      { role: 'model', text: 'Hi! How can I help?' },
    ]);
    expect(result.current.hasError).toBe(false);
    expect(result.current.isSending).toBe(false);
  });

  it('sets hasError and takes the unanswered user message back when the request fails', async () => {
    mockSendMessage.mockRejectedValue(new Error('network down'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.sendMessage('Hello');
    });

    // The screen restores the text for a retry; no two user turns in a row.
    expect(ok).toBe(false);
    expect(result.current.messages).toEqual([]);
    expect(result.current.hasError).toBe(true);
    expect(result.current.isSending).toBe(false);
    warn.mockRestore();
  });

  it('keeps the earlier conversation when a later request fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSendMessage.mockResolvedValueOnce('Hi!').mockRejectedValueOnce(new Error('down'));
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });
    await act(async () => {
      await result.current.sendMessage('one');
    });
    await act(async () => {
      await result.current.sendMessage('two');
    });
    expect(result.current.messages).toEqual([
      { role: 'user', text: 'one' },
      { role: 'model', text: 'Hi!' },
    ]);
    warn.mockRestore();
  });

  it('sends only the recent tail of a long conversation to the LLM', async () => {
    mockSendMessage.mockResolvedValue('ok');
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });
    for (let i = 0; i < 8; i++) {
      await act(async () => {
        await result.current.sendMessage(`q${i}`);
      });
    }
    expect(result.current.messages).toHaveLength(16);
    const sentHistory = mockSendMessage.mock.calls.at(-1)![0];
    expect(sentHistory.length).toBeLessThanOrEqual(MAX_HISTORY_MESSAGES);
    expect(sentHistory.at(-1)).toEqual({ role: 'user', text: 'q7' });
  });
});

describe('error diagnosis', () => {
  it('surfaces the cause in development instead of swallowing it', async () => {
    mockSendMessage.mockRejectedValue(new Error('Gemini rejected the credentials (HTTP 401).'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });

    await act(async () => {
      await result.current.sendMessage('Hello');
    });

    expect(result.current.hasError).toBe(true);
    expect(warn).toHaveBeenCalled();
    expect(result.current.errorDetail).toMatch(/401/);

    warn.mockRestore();
  });

  it('clears a previous cause when a later message succeeds', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockSendMessage.mockRejectedValueOnce(new Error('boom'));
    const { result } = await renderHook(() => useChatStore(), { wrapper: ChatProvider });
    await act(async () => {
      await result.current.sendMessage('one');
    });
    expect(result.current.errorDetail).not.toBeNull();

    mockSendMessage.mockResolvedValueOnce('All good');
    await act(async () => {
      await result.current.sendMessage('two');
    });

    expect(result.current.hasError).toBe(false);
    expect(result.current.errorDetail).toBeNull();

    warn.mockRestore();
  });
});
