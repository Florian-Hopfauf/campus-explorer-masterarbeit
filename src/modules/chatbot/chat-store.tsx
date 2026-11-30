import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { knowledgeBase } from '@/data/knowledge-base';
import { useAppLanguage } from '@/i18n/use-app-language';
import { DEV_BUILD } from '@/constants/dev-build';
import { geminiLlmService } from './gemini-service';
import { buildSystemPrompt, trimHistory, type ChatMessage } from './llm-service';

// In memory only on purpose: nothing the user asked survives an app restart.
type ChatStoreState = {
  messages: ChatMessage[];
  isSending: boolean;
  hasError: boolean;
  /** Developer-facing failure cause; always `null` in production. */
  errorDetail: string | null;
  /** On failure, removes the unanswered message and resolves `false` (retry). */
  sendMessage: (text: string) => Promise<boolean>;
};

const ChatContext = createContext<ChatStoreState | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const lang = useAppLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const value = useMemo<ChatStoreState>(
    () => ({
      messages,
      isSending,
      hasError,
      errorDetail,
      sendMessage: async (text: string) => {
        const userMessage: ChatMessage = { role: 'user', text };
        const nextHistory = [...messages, userMessage];
        setMessages(nextHistory);
        setIsSending(true);
        setHasError(false);
        setErrorDetail(null);
        try {
          const systemPrompt = buildSystemPrompt(knowledgeBase, lang);
          // Only the recent tail goes out (cost, latency, data minimization).
          const reply = await geminiLlmService.sendMessage(
            trimHistory(nextHistory),
            systemPrompt
          );
          setMessages((prev) => [...prev, { role: 'model', text: reply }]);
          return true;
        } catch (error) {
          // Not __DEV__-gated, so failures show in release builds too. The
          // message carries neither the key nor chat content.
          console.warn('[ChatProvider] Siggi request failed:', error);
          setHasError(true);
          setErrorDetail(
            DEV_BUILD ? (error instanceof Error ? error.message : String(error)) : null
          );
          setMessages((prev) => prev.filter((message) => message !== userMessage));
          return false;
        } finally {
          setIsSending(false);
        }
      },
    }),
    [messages, isSending, hasError, errorDetail, lang]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChatStore(): ChatStoreState {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChatStore must be used within a ChatProvider');
  }
  return context;
}
