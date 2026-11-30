import {
  buildGeminiHeaders,
  buildGeminiRequestBody,
  buildGeminiUrl,
  describeGeminiFailure,
  GeminiError,
  parseGeminiResponse,
  sendGeminiMessage,
} from '../gemini-service';

describe('buildGeminiUrl', () => {
  it('builds the generateContent endpoint without the api key in the URL', () => {
    const url = buildGeminiUrl();
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent'
    );
    expect(url).not.toMatch(/key=/);
  });
});

describe('buildGeminiHeaders', () => {
  it('sends the api key as the x-goog-api-key header', () => {
    expect(buildGeminiHeaders('test-key')).toEqual({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'test-key',
    });
  });
});

describe('buildGeminiRequestBody', () => {
  it('maps chat history to Gemini contents and embeds the system prompt', () => {
    const body = buildGeminiRequestBody(
      [
        { role: 'user', text: 'Where is the library?' },
        { role: 'model', text: 'Near the main building.' },
      ],
      'You are Siggi.'
    );
    expect(body).toEqual({
      systemInstruction: { parts: [{ text: 'You are Siggi.' }] },
      contents: [
        { role: 'user', parts: [{ text: 'Where is the library?' }] },
        { role: 'model', parts: [{ text: 'Near the main building.' }] },
      ],
    });
  });
});

describe('parseGeminiResponse', () => {
  it('extracts the reply text from the first candidate', () => {
    const json = {
      candidates: [{ content: { parts: [{ text: 'Hi there!' }], role: 'model' } }],
    };
    expect(parseGeminiResponse(json)).toBe('Hi there!');
  });

  it('joins all text parts of the first candidate', () => {
    const json = {
      candidates: [
        { content: { parts: [{ text: 'Hi ' }, { inlineData: {} }, { text: 'there!' }] } },
      ],
    };
    expect(parseGeminiResponse(json)).toBe('Hi there!');
  });

  it('returns null when there are no candidates or no text', () => {
    expect(parseGeminiResponse({ candidates: [{ content: { parts: [{}] } }] })).toBeNull();
    expect(parseGeminiResponse({ candidates: [] })).toBeNull();
    expect(parseGeminiResponse({})).toBeNull();
    expect(parseGeminiResponse(null)).toBeNull();
  });
});

describe('describeGeminiFailure', () => {
  // The whole point: these must not read alike.
  it('names a missing key', () => {
    expect(describeGeminiFailure({ reason: 'missing-key' })).toMatch(/EXPO_PUBLIC_GEMINI_API_KEY/);
  });

  it('names rejected credentials and points at .env', () => {
    const text = describeGeminiFailure({
      reason: 'http',
      status: 401,
      detail: 'ACCESS_TOKEN_TYPE_UNSUPPORTED',
    });
    expect(text).toMatch(/401/);
    expect(text).toMatch(/ACCESS_TOKEN_TYPE_UNSUPPORTED/);
    expect(text).toMatch(/\.env/);
  });

  it('describes a non-auth http failure without blaming the key', () => {
    const text = describeGeminiFailure({ reason: 'http', status: 503, detail: 'overloaded' });
    expect(text).toMatch(/503/);
    expect(text).not.toMatch(/\.env/);
  });

  it('distinguishes an unreachable API from a rejected one', () => {
    const text = describeGeminiFailure({ reason: 'network', detail: 'Network request failed' });
    expect(text).toMatch(/Network request failed/);
    expect(text).not.toMatch(/\d{3}/); // no status code, there wasn't one
  });

  it('names an empty response', () => {
    expect(describeGeminiFailure({ reason: 'empty-response' })).toMatch(/no text/i);
  });

  it('produces a different description for every reason', () => {
    const texts = [
      describeGeminiFailure({ reason: 'missing-key' }),
      describeGeminiFailure({ reason: 'http', status: 401, detail: 'x' }),
      describeGeminiFailure({ reason: 'empty-response' }),
      describeGeminiFailure({ reason: 'network', detail: 'x' }),
    ];
    expect(new Set(texts).size).toBe(texts.length);
  });
});

describe('GeminiError', () => {
  it('carries the failure and describes itself in its message', () => {
    const error = new GeminiError({ reason: 'http', status: 401, detail: 'nope' });
    expect(error.failure).toEqual({ reason: 'http', status: 401, detail: 'nope' });
    expect(error.message).toBe(describeGeminiFailure(error.failure));
  });
});

describe('sendGeminiMessage timeout', () => {
  const realFetch = globalThis.fetch;
  const reply = { candidates: [{ content: { parts: [{ text: 'hi' }] } }] };

  // Resolves after `delayMs` unless the request is aborted first.
  const slowFetch = (delayMs: number) =>
    jest.fn((_url: unknown, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const timer = setTimeout(
          () => resolve({ ok: true, json: async () => reply } as Response),
          delayMs
        );
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('aborted'));
        });
      })
    );

  beforeEach(() => {
    jest.useFakeTimers();
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = 'test-key';
  });
  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = realFetch;
    delete process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  });

  it('still succeeds when the answer arrives after 20 s', async () => {
    globalThis.fetch = slowFetch(20000) as unknown as typeof fetch;
    const result = sendGeminiMessage([{ role: 'user', text: 'x' }], 'sys');
    await jest.advanceTimersByTimeAsync(20000);
    await expect(result).resolves.toBe('hi');
  });

  it('retries a timed-out request once and gives up after 2 x 25 s', async () => {
    const fetchMock = slowFetch(200000);
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const result = sendGeminiMessage([{ role: 'user', text: 'x' }], 'sys');
    const settled = jest.fn();
    result.catch(settled);
    await jest.advanceTimersByTimeAsync(25000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(24000);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1000);
    await expect(result).rejects.toMatchObject({
      failure: { reason: 'network', detail: 'no answer within 25 s' },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('a fast second attempt answers after a timed-out first one', async () => {
    const slow = slowFetch(200000);
    const fast = slowFetch(1000);
    globalThis.fetch = jest.fn((url: unknown, init?: RequestInit) =>
      slow.mock.calls.length === 0 ? slow(url, init) : fast(url, init)
    ) as unknown as typeof fetch;
    const result = sendGeminiMessage([{ role: 'user', text: 'x' }], 'sys');
    await jest.advanceTimersByTimeAsync(26000);
    await expect(result).resolves.toBe('hi');
  });

  it('does not retry a transport error', async () => {
    const fetchMock = jest.fn(async () => {
      throw new Error('Network request failed');
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    await expect(sendGeminiMessage([{ role: 'user', text: 'x' }], 'sys')).rejects.toMatchObject({
      failure: { reason: 'network', detail: 'Network request failed' },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
