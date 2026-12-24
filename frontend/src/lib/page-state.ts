import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

/**
 * State that comes back with «Voltar». Each entry of the browser history has its own `location.key`; what a page keeps here is
 * stored (sessionStorage) under that key, so going back to an earlier screen finds it as it was: the tab, the filter, the step, the
 * sorting. A new visit to the same address has a new key and starts clean, except for what is `lasting` (the study panel):
 * arriving at a plain address (the side menu, «Início») finds it as it was on the last visit to that page. An address with a
 * query asks for something precise and is obeyed.
 */
const KEY = (locationKey: string, name: string) => `pageState:${locationKey}:${name}`;
const LAST = (pathname: string, name: string) => `pageLast:${pathname}:${name}`;

export function usePageState<T>(name: string, initial: T | (() => T), lasting = false): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, pathname, search } = useLocation();
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = sessionStorage.getItem(KEY(key, name)) ?? (lasting && !search ? sessionStorage.getItem(LAST(pathname, name)) : null);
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
      if (lasting) sessionStorage.setItem(LAST(pathname, name), JSON.stringify(value));
    } catch {
      /* private mode or full: the state is just not kept */
    }
  }, [key, pathname, name, value, lasting]);
  const set = useCallback((next: T | ((previous: T) => T)) => setValue(typeof next === 'function' ? (next as (p: T) => T)(current.current) : next), []);
  return [value, set];
}

const memory = new Map<string, unknown>();

/** As a lasting usePageState, for values that cannot be written as text (React nodes): kept while the app stays open. */
export function useKeptState<T>(name: string, initial: T): [T, (value: T | ((previous: T) => T)) => void] {
  const { key, pathname, search } = useLocation();
  const [value, setValue] = useState<T>(() => {
    if (memory.has(KEY(key, name))) return memory.get(KEY(key, name)) as T;
    return !search && memory.has(LAST(pathname, name)) ? (memory.get(LAST(pathname, name)) as T) : initial;
  });
  useEffect(() => {
    memory.set(KEY(key, name), value);
    memory.set(LAST(pathname, name), value);
  }, [key, pathname, name, value]);
  return [value, setValue];
}

const SCROLLERS = ['conteudo'];
const scrollKey = (locationKey: string) => `pageScroll:${locationKey}`;
const panelScrollKey = () => `panelScroll:${window.location.pathname}`;

/** The scrolling regions of the page: the shell's content and the full-height practice/meditation column. */
function regions(): { id: string; el: HTMLElement }[] {
  const found = SCROLLERS.map((id) => ({ id, el: document.getElementById(id) })).filter((r): r is { id: string; el: HTMLElement } => !!r.el);
  const practice = document.querySelector<HTMLElement>('.practice-main');
  // boxes with their own scroll (the study panels) ask for it with data-keep-scroll="name"
  const kept = [...document.querySelectorAll<HTMLElement>('[data-keep-scroll]')].map((el) => ({ id: el.dataset.keepScroll!, el }));
  return [...found, ...(practice ? [{ id: 'practice-main', el: practice }] : []), ...kept];
}

const read = (key: string): Record<string, number> => {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
};

export function saveScroll(locationKey: string) {
  try {
    const all = regions();
    sessionStorage.setItem(scrollKey(locationKey), JSON.stringify(Object.fromEntries(all.map((r) => [r.id, r.el.scrollTop]))));
    // the panels are also kept per page, for a later visit through the menu
    const panels = all.filter((r) => r.el.dataset.keepScroll);
    if (panels.length) sessionStorage.setItem(panelScrollKey(), JSON.stringify({ ...read(panelScrollKey()), ...Object.fromEntries(panels.map((r) => [r.id, r.el.scrollTop])) }));
  } catch {
    /* private mode */
  }
}

/** Puts every region back where it was, trying again while the page is still filling in (data arrives after the route). */
export function restoreScroll(locationKey: string): () => void {
  return scrollBack(read(scrollKey(locationKey)));
}

/** A new visit to a page: only its study panels go back to where they were, the page itself starts at the top. */
export function restorePanelScroll(): () => void {
  return scrollBack(read(panelScrollKey()));
}

function scrollBack(saved: Record<string, number>): () => void {
  const timers = [0, 80, 250, 600, 1200, 2500, 4000].map((ms) =>
    setTimeout(() => {
      for (const { id, el } of regions()) if (saved[id] !== undefined && Math.abs(el.scrollTop - saved[id]) > 2) el.scrollTo({ top: saved[id] });
    }, ms),
  );
  const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
  const stop = () => {
    timers.forEach(clearTimeout);
    events.forEach((e) => window.removeEventListener(e, stop, true));
  };
  events.forEach((e) => window.addEventListener(e, stop, { capture: true, passive: true }));
  return stop;
}
