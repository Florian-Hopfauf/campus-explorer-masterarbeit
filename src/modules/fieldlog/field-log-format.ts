// Pure helpers for the field-test debug log.

export type FieldLogEntry = {
  /** ISO timestamp (device local time is derivable from it). */
  t: string;
  /** Event type, e.g. "gps", "route", "nav.start", "note", "error". */
  type: string;
  data?: Record<string, unknown>;
};

/** One JSON line per entry (JSONL). Never throws: unserializable data is replaced. */
export function formatEntry(entry: FieldLogEntry): string {
  try {
    return JSON.stringify(entry);
  } catch {
    return JSON.stringify({ t: entry.t, type: entry.type, data: { unserializable: true } });
  }
}

/** Drops query string and fragment so access tokens / API keys never land in the log. */
export function redactUrl(url: string): string {
  const cut = url.search(/[?#]/);
  return cut === -1 ? url : url.slice(0, cut);
}

/** Map entries whose value changed (or appeared) between two snapshots. */
export function diffRecord<V>(
  prev: Record<string, V>,
  next: Record<string, V>
): { key: string; from: V | undefined; to: V }[] {
  return Object.keys(next)
    .filter((key) => prev[key] !== next[key])
    .map((key) => ({ key, from: prev[key], to: next[key] }));
}

/** Compact, readable form of console arguments (errors keep their stack head). */
export function stringifyArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (arg instanceof Error) {
        const stack = arg.stack?.split('\n').slice(0, 4).join(' | ');
        return `${arg.name}: ${arg.message}${stack ? ` [${stack}]` : ''}`;
      }
      if (typeof arg === 'string') return arg;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ')
    .slice(0, 2000);
}

/** Chunk file name; zero-padded so a plain sort restores write order. */
export function chunkFileName(sessionStartMs: number, seq: number): string {
  return `chunk-${sessionStartMs}-${String(seq).padStart(5, '0')}.jsonl`;
}
