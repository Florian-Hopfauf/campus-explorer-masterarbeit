import type { KnowledgeEntry } from '@/data/knowledge-base';
import type { ChatMessage } from '../llm-service';
import { buildSystemPrompt, MAX_HISTORY_MESSAGES, trimHistory } from '../llm-service';

const entries: KnowledgeEntry[] = [
  {
    id: 'kb-1',
    topic: { de: 'Bibliothek', en: 'Library' },
    answer: { de: 'Lernplätze im Erdgeschoss.', en: 'Study spaces on the ground floor.' },
  },
];

describe('buildSystemPrompt', () => {
  it('includes each fact in the requested language only', () => {
    const prompt = buildSystemPrompt(entries, 'de');
    expect(prompt).toContain('Bibliothek: Lernplätze im Erdgeschoss.');
    expect(prompt).not.toContain('Study spaces on the ground floor.');
  });

  it('instructs the model to match the user language, falling back to the requested one', () => {
    expect(buildSystemPrompt(entries, 'de')).toMatch(/same language as the user's latest message/i);
    expect(buildSystemPrompt(entries, 'de')).toContain('German');
    expect(buildSystemPrompt(entries, 'en')).toContain('English');
  });

  it('allows general knowledge within the topics, the known facts taking precedence', () => {
    const prompt = buildSystemPrompt(entries, 'en');
    expect(prompt).toMatch(/general knowledge/i);
    expect(prompt).toContain('city of Siegen');
    expect(prompt).toMatch(/take precedence/i);
  });

  it('instructs the model not to invent specific details and to defer to the Contacts screen', () => {
    const prompt = buildSystemPrompt(entries, 'en');
    expect(prompt).toMatch(/never invent specific details/i);
    expect(prompt).toMatch(/outside your topics/i);
    // Same name as the screen title (contacts.title), not "Service Finder".
    expect(prompt).toContain('"Contacts" screen');
    expect(prompt).not.toMatch(/service finder/i);
    expect(buildSystemPrompt(entries, 'de')).toContain('"Kontakte" screen');
  });
});

describe('trimHistory', () => {
  const turn = (i: number): ChatMessage[] => [
    { role: 'user', text: `q${i}` },
    { role: 'model', text: `a${i}` },
  ];

  it('keeps a short history unchanged', () => {
    const history = [...turn(1), ...turn(2)];
    expect(trimHistory(history)).toEqual(history);
  });

  it(`sends at most the last ${MAX_HISTORY_MESSAGES} messages`, () => {
    const history = Array.from({ length: 8 }, (_, i) => turn(i)).flat();
    history.push({ role: 'user', text: 'latest' });
    const trimmed = trimHistory(history);
    expect(trimmed.length).toBeLessThanOrEqual(MAX_HISTORY_MESSAGES);
    expect(trimmed[trimmed.length - 1]).toEqual({ role: 'user', text: 'latest' });
  });

  it('never starts with a model message', () => {
    const history = [...turn(1), ...turn(2), { role: 'user' as const, text: 'q3' }];
    const trimmed = trimHistory(history, 4);
    expect(trimmed[0].role).toBe('user');
    expect(trimmed).toEqual([turn(2)[0], turn(2)[1], { role: 'user', text: 'q3' }]);
  });
});
