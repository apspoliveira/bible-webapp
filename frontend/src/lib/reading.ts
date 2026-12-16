// How the reading text looks (the «Aa» button). The same key and attributes are applied to the legacy
// pages by src/js/app-shell.js, so Bible, library reader, lesson, commentary and practice agree.
import { useSyncExternalStore } from 'react';

export const READING_KEY = 'readingPrefs.v1';
export interface ReadingPrefs {
  size: 'small' | 'normal' | 'large' | 'huge';
  leading: 'tight' | 'normal' | 'loose';
  width: 'narrow' | 'normal' | 'wide';
}
const DEFAULTS: ReadingPrefs = { size: 'normal', leading: 'normal', width: 'normal' };
const listeners = new Set<() => void>();

function read(): string {
  try {
    return localStorage.getItem(READING_KEY) ?? '';
  } catch {
    return '';
  }
}

function parse(value: string): ReadingPrefs {
  try {
    return { ...DEFAULTS, ...(JSON.parse(value || '{}') as Partial<ReadingPrefs>) };
  } catch {
    return DEFAULTS;
  }
}

export function applyReading(prefs: ReadingPrefs = parse(read())) {
  for (const [key, value] of Object.entries(prefs)) document.documentElement.setAttribute(`data-read-${key}`, value);
}

export function useReading() {
  const prefs = parse(useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), read, () => ''));
  const set = (change: Partial<ReadingPrefs>) => {
    const next = { ...prefs, ...change };
    try {
      localStorage.setItem(READING_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    applyReading(next);
    listeners.forEach((l) => l());
  };
  return [prefs, set] as const;
}
