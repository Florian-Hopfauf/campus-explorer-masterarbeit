// Field-test debug log: JSONL chunk files plus logcat ([FIELDLOG]). Active only
// with EXPO_PUBLIC_FIELD_TEST_STATIONS set, so off in Jest and normal builds.
import * as FileSystem from 'expo-file-system/legacy';

import { FIELD_TEST_ACTIVE } from '@/data/field-test-data';

import { chunkFileName, formatEntry, type FieldLogEntry } from './field-log-format';

export const FIELD_LOG_ENABLED = FIELD_TEST_ACTIVE;

const LOG_DIR = `${FileSystem.documentDirectory}fieldlog/`;
const FLUSH_INTERVAL_MS = 5000;

// The original console.log, captured before any tap replaces console methods.
const rawLog = console.log.bind(console);

const sessionStart = Date.now();
let seq = 0;
let buffer: string[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let flushing: Promise<void> = Promise.resolve();
let started = false;
const counts = { entries: 0, notes: 0 };

/** Latest known app state, attached to every note so a report is self-contained. */
const context: Record<string, unknown> = {};

export function setFieldLogContext(patch: Record<string, unknown>): void {
  Object.assign(context, patch);
}

export function fieldLog(type: string, data?: Record<string, unknown>): void {
  if (!FIELD_LOG_ENABLED) return;
  const entry: FieldLogEntry = { t: new Date().toISOString(), type, ...(data ? { data } : {}) };
  const line = formatEntry(entry);
  buffer.push(line);
  counts.entries += 1;
  rawLog(`[FIELDLOG] ${line}`);
}

export function fieldLogNote(text: string): void {
  counts.notes += 1;
  fieldLog('note', { text, context: { ...context } });
  void flushFieldLog();
}

export function fieldLogCounts(): { entries: number; notes: number } {
  return { ...counts };
}

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(LOG_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(LOG_DIR, { intermediates: true });
  }
}

/** Writes the buffered lines as the next chunk file. Serialized, never throws. */
export function flushFieldLog(): Promise<void> {
  flushing = flushing.then(async () => {
    if (buffer.length === 0) return;
    const lines = buffer;
    buffer = [];
    try {
      await ensureDir();
      seq += 1;
      await FileSystem.writeAsStringAsync(
        LOG_DIR + chunkFileName(sessionStart, seq),
        lines.join('\n') + '\n'
      );
    } catch (error) {
      // Put the lines back so the next flush retries them.
      buffer = lines.concat(buffer);
      rawLog(`[FIELDLOG] flush failed: ${String(error)}`);
    }
  });
  return flushing;
}

export function startFieldLog(meta: Record<string, unknown>): void {
  if (!FIELD_LOG_ENABLED || started) return;
  started = true;
  fieldLog('session.start', { sessionStart, ...meta });
  flushTimer = setInterval(() => void flushFieldLog(), FLUSH_INTERVAL_MS);
}

async function chunkFiles(): Promise<string[]> {
  await ensureDir();
  const names = await FileSystem.readDirectoryAsync(LOG_DIR);
  return names.filter((n) => n.endsWith('.jsonl')).sort();
}

/** All chunks of all sessions, in write order, as one JSONL string. */
export async function readFullFieldLog(): Promise<string> {
  await flushFieldLog();
  const names = await chunkFiles();
  const parts: string[] = [];
  for (const name of names) {
    parts.push(await FileSystem.readAsStringAsync(LOG_DIR + name));
  }
  return parts.join('');
}

/** Writes the log to a folder picked via SAF; null if the picker was cancelled. */
export async function exportFieldLog(): Promise<string | null> {
  const content = await readFullFieldLog();
  const saf = FileSystem.StorageAccessFramework;
  const permission = await saf.requestDirectoryPermissionsAsync();
  if (!permission.granted) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const name = `campus-explorer-fieldlog-${stamp}`;
  const uri = await saf.createFileAsync(permission.directoryUri, name, 'text/plain');
  await FileSystem.writeAsStringAsync(uri, content);
  fieldLog('export', { name, bytes: content.length });
  return name;
}

/** Deletes all stored chunks (e.g. before a fresh field-test run). */
export async function clearFieldLog(): Promise<void> {
  await flushFieldLog();
  await FileSystem.deleteAsync(LOG_DIR, { idempotent: true });
  counts.entries = 0;
  counts.notes = 0;
  fieldLog('log.cleared');
}

/** Test/cleanup hook; the app itself never stops the log. */
export function stopFieldLog(): void {
  if (flushTimer) clearInterval(flushTimer);
  flushTimer = null;
  started = false;
}
