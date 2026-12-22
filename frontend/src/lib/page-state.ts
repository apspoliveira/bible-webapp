import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * State that comes back with «Voltar». Each entry of the browser history has its own `location.key`; what a page keeps here is
 * stored (sessionStorage) under that key, so going back to an earlier screen finds it as it was: the tab, the filter, the step, the
 * sorting. A new visit to the same address has a new key and starts clean.
 */
const KEY = (locationKey: string, name: string) => `pageState:${locationKey}:${name}`;

export function usePageState<T>(name: string, initial: T | (() => T)): [T, (value: T | ((previous: T) => T)) => void] {
  const { key } = useLocation();
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = sessionStorage.getItem(KEY(key, name));
      if (stored !== null) return JSON.parse(stored) as T;
    } catch {
      /* unreadable or private mode: start from the initial value */
    }
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  const current = useRef(value);
  current.current = value;
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY(key, name), JSON.stringify(value));
    } catch {
      /* private mode or full: the state is just not kept */
    }
  }, [key, name, value]);
  const set = useCallback((next: T | ((previous: T) => T)) => setValue(typeof next === 'function' ? (next as (p: T) => T)(current.current) : next), []);
  return [value, set];
}

const SCROLLERS = ['conteudo'];
const scrollKey = (locationKey: string) => `pageScroll:${locationKey}`;

/** The scrolling regions of the page: the shell's content and the full-height practice/meditation column. */
function regions(): { id: string; el: HTMLElement }[] {
  const found = SCROLLERS.map((id) => ({ id, el: document.getElementById(id) })).filter((r): r is { id: string; el: HTMLElement } => !!r.el);
  const practice = document.querySelector<HTMLElement>('.practice-main');
  return practice ? [...found, { id: 'practice-main', el: practice }] : found;
}

export function saveScroll(locationKey: string) {
  try {
    sessionStorage.setItem(scrollKey(locationKey), JSON.stringify(Object.fromEntries(regions().map((r) => [r.id, r.el.scrollTop]))));
  } catch {
    /* private mode */
  }
}

/** Puts every region back where it was, trying again while the page is still filling in (data arrives after the route). */
export function restoreScroll(locationKey: string): () => void {
  let saved: Record<string, number> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(scrollKey(locationKey)) || '{}') || {};
  } catch {
    /* nothing saved */
  }
  const timers = [0, 80, 250, 600, 1200].map((ms) =>
    setTimeout(() => {
      for (const { id, el } of regions()) if (saved[id] !== undefined && Math.abs(el.scrollTop - saved[id]) > 2) el.scrollTo({ top: saved[id] });
    }, ms),
  );
  return () => timers.forEach(clearTimeout);
}
