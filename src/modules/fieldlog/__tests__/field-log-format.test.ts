import {
  chunkFileName,
  diffRecord,
  formatEntry,
  redactUrl,
  stringifyArgs,
} from '../field-log-format';

describe('field-log-format', () => {
  it('formats an entry as a single JSON line', () => {
    const line = formatEntry({ t: '2026-10-06T10:00:00.000Z', type: 'gps', data: { acc: 5 } });
    expect(line).not.toContain('\n');
    expect(JSON.parse(line)).toEqual({ t: '2026-10-06T10:00:00.000Z', type: 'gps', data: { acc: 5 } });
  });

  it('survives circular data', () => {
    const data: Record<string, unknown> = {};
    data.self = data;
    const line = formatEntry({ t: 'x', type: 'boom', data });
    expect(JSON.parse(line)).toEqual({ t: 'x', type: 'boom', data: { unserializable: true } });
  });

  it('strips query strings so tokens never reach the log', () => {
    expect(redactUrl('https://api.mapbox.com/directions/v5/x?access_token=pk.abc')).toBe(
      'https://api.mapbox.com/directions/v5/x'
    );
    expect(redactUrl('https://g.example/v1:gen?key=SECRET#frag')).toBe('https://g.example/v1:gen');
    expect(redactUrl('https://plain.example/path')).toBe('https://plain.example/path');
  });

  it('diffs changed and new keys only', () => {
    expect(diffRecord({ a: 'x', b: 'y' }, { a: 'x', b: 'z', c: 'n' })).toEqual([
      { key: 'b', from: 'y', to: 'z' },
      { key: 'c', from: undefined, to: 'n' },
    ]);
  });

  it('stringifies console args including errors', () => {
    const out = stringifyArgs(['msg', { a: 1 }, new Error('bad')]);
    expect(out).toContain('msg {"a":1} Error: bad');
  });

  it('pads chunk numbers so sorting keeps order', () => {
    const names = [chunkFileName(1, 10), chunkFileName(1, 2)].sort();
    expect(names).toEqual(['chunk-1-00002.jsonl', 'chunk-1-00010.jsonl']);
  });
});
