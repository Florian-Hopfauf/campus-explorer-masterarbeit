import type { ChatMessage, LlmService } from './llm-service';

// The key ships in the bundle (EXPO_PUBLIC_*): accepted prototype risk, spend-limited.
// 3.1-flash-lite answers in 2-20 s (3.5 took 17-65 s); older models 404 for new keys.
const GEMINI_MODEL = 'gemini-3.1-flash-lite';
// Per attempt; one retry caps the wait at 50 s instead of a 100 s outlier.
const REQUEST_TIMEOUT_MS = 25000;
const MAX_ATTEMPTS = 2;
const TIMEOUT_DETAIL = `no answer within ${REQUEST_TIMEOUT_MS / 1000} s`;

// Key in a header, not `?key=`: URLs end up in logs and error messages.
export function buildGeminiUrl(model: string = GEMINI_MODEL): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

export function buildGeminiHeaders(apiKey: string): Record<string, string> {
  return { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey };
}

export function buildGeminiRequestBody(history: ChatMessage[], systemPrompt: string) {
  return {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: history.map((message) => ({
      role: message.role,
      parts: [{ text: message.text }],
    })),
  };
}

export function parseGeminiResponse(json: unknown): string | null {
  const candidates = (json as { candidates?: unknown[] } | null)?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return null;
  }
  const parts = (candidates[0] as { content?: { parts?: unknown[] } })?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    return null;
  }
  // A reply can be split over several parts; join the text parts.
  const text = parts
    .map((part) => (part as { text?: unknown })?.text)
    .filter((value): value is string => typeof value === 'string')
    .join('');
  return text.length > 0 ? text : null;
}

// A network failure has no status code, so a status alone can't tell
// "offline" from "key rejected".
export type GeminiFailure =
  | { reason: 'missing-key' }
  | { reason: 'http'; status: number; detail: string }
  | { reason: 'empty-response' }
  | { reason: 'network'; detail: string };

// Response bodies can be long; the first few lines carry the cause.
const MAX_DETAIL_CHARS = 300;

// Developer-facing; never contains the API key or chat content.
export function describeGeminiFailure(failure: GeminiFailure): string {
  switch (failure.reason) {
    case 'missing-key':
      return 'EXPO_PUBLIC_GEMINI_API_KEY is not set — add it to .env and restart Metro.';
    case 'http':
      return failure.status === 401 || failure.status === 403
        ? `Gemini rejected the credentials (HTTP ${failure.status}). The key in .env is not a valid AI Studio key, or its project has the Generative Language API disabled. Response: ${failure.detail}`
        : `Gemini refused the request (HTTP ${failure.status}). Response: ${failure.detail}`;
    case 'empty-response':
      return 'Gemini returned no text — empty candidate list (possibly a safety filter).';
    case 'network':
      return `Gemini was unreachable: ${failure.detail} — offline, DNS, or the request timed out.`;
  }
}

export class GeminiError extends Error {
  readonly failure: GeminiFailure;
  constructor(failure: GeminiFailure) {
    super(describeGeminiFailure(failure));
    this.name = 'GeminiError';
    this.failure = failure;
  }
}

export async function sendGeminiMessage(
  history: ChatMessage[],
  systemPrompt: string
): Promise<string> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiError({ reason: 'missing-key' });
  }
  const body = JSON.stringify(buildGeminiRequestBody(history, systemPrompt));
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestOnce(apiKey, body);
    } catch (error) {
      // Only a timeout is retried: the delay is random queueing at Google.
      const timedOut =
        error instanceof GeminiError &&
        error.failure.reason === 'network' &&
        error.failure.detail === TIMEOUT_DETAIL;
      if (!timedOut || attempt >= MAX_ATTEMPTS) throw error;
    }
  }
}

async function requestOnce(apiKey: string, body: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetch(buildGeminiUrl(), {
        method: 'POST',
        headers: buildGeminiHeaders(apiKey),
        body,
        signal: controller.signal,
      });
    } catch (error) {
      // fetch only rejects for transport failures (incl. the abort above).
      throw new GeminiError({
        reason: 'network',
        detail: controller.signal.aborted
          ? TIMEOUT_DETAIL
          : error instanceof Error
            ? error.message
            : String(error),
      });
    }
    if (!response.ok) {
      // The body carries Google's reason (e.g. ACCESS_TOKEN_TYPE_UNSUPPORTED).
      const detail = await response.text().catch(() => '');
      throw new GeminiError({
        reason: 'http',
        status: response.status,
        detail: detail.slice(0, MAX_DETAIL_CHARS),
      });
    }
    const text = parseGeminiResponse(await response.json());
    if (!text) {
      throw new GeminiError({ reason: 'empty-response' });
    }
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

export const geminiLlmService: LlmService = { sendMessage: sendGeminiMessage };
