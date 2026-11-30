// Field-test log taps: console warnings/errors, uncaught errors and network
// requests (URL without query string, so no tokens).
import { FIELD_LOG_ENABLED, fieldLog, flushFieldLog } from './field-log';
import { redactUrl, stringifyArgs } from './field-log-format';

let installed = false;

export function installFieldLogTaps(): void {
  if (!FIELD_LOG_ENABLED || installed) return;
  installed = true;

  for (const level of ['warn', 'error'] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      try {
        fieldLog(`console.${level}`, { msg: stringifyArgs(args) });
      } catch {
        // Logging must never break the caller.
      }
      original(...args);
    };
  }

  const previousHandler = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    fieldLog('js.error', { fatal: !!isFatal, msg: stringifyArgs([error]) });
    void flushFieldLog();
    previousHandler(error, isFatal);
  });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
    const url = redactUrl(rawUrl);
    const method =
      init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET');
    const started = Date.now();
    try {
      const response = await originalFetch(input, init);
      fieldLog('net', { method, url, status: response.status, ms: Date.now() - started });
      return response;
    } catch (error) {
      fieldLog('net.error', { method, url, ms: Date.now() - started, msg: stringifyArgs([error]) });
      throw error;
    }
  };
}
