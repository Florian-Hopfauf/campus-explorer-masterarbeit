import type { KnowledgeEntry } from '@/data/knowledge-base';

export type ChatRole = 'user' | 'model';

export type ChatMessage = {
  role: ChatRole;
  text: string;
};

// Provider-agnostic seam, so the LLM backend can be swapped.
export interface LlmService {
  sendMessage(history: ChatMessage[], systemPrompt: string): Promise<string>;
}

// Cost/latency guard; a few exchanges are enough context for follow-ups.
export const MAX_HISTORY_MESSAGES = 10;

// Starts at a user message: Gemini expects the conversation to open with one.
export function trimHistory(
  history: ChatMessage[],
  max: number = MAX_HISTORY_MESSAGES
): ChatMessage[] {
  const tail = history.slice(-max);
  const firstUser = tail.findIndex((message) => message.role === 'user');
  return firstUser === -1 ? [] : tail.slice(firstUser);
}

export function buildSystemPrompt(entries: KnowledgeEntry[], lang: 'de' | 'en'): string {
  const languageName = lang === 'de' ? 'German' : 'English';
  // Must match the UI name (contacts.title), not "Service Finder".
  const contacts = `the in-app ${lang === 'de' ? '"Kontakte"' : '"Contacts"'} screen (reachable via the Profile tab)`;
  const facts = entries.map((entry) => `- ${entry.topic[lang]}: ${entry.answer[lang]}`).join('\n');
  return [
    'You are Siggi, the friendly campus guide mascot of the Campus Explorer app for University of Siegen first-year students.',
    `Respond in the same language as the user's latest message, in short, friendly sentences. If that language is unclear, respond in ${languageName}.`,
    'Your topics are the University of Siegen, studying and student life, and the city of Siegen. Within these topics you may answer from your general knowledge, too.',
    'When the known facts below cover a question, use them; they take precedence over your general knowledge.',
    `Never invent specific details such as room numbers, phone numbers, e-mail addresses, opening hours, prices or deadlines. If such a detail is not in the known facts, say you are not sure and point the user to ${contacts} or the official university website.`,
    `If a question is clearly outside your topics, say kindly that this is not your area and point the user to ${contacts}.`,
    'Known facts:',
    facts,
  ].join('\n');
}
