import { useCallback, useSyncExternalStore } from 'react';
import { NAV_GROUPS, type NavGroup } from '@/lib/routes';

/**
 * «Modo simples»: on by default. The menu and the home page show only the essentials and the secondary
 * controls of the pages fold away (html[data-simple] in index.css, the `adv-only` class); nothing is removed:
 * the switch brings the full app back and every page still opens by its address or the search box.
 */
const KEY = 'modoSimples';
const listeners = new Set<() => void>();

export function isSimple(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}
function apply() {
  if (isSimple()) document.documentElement.dataset.simple = '1';
  else delete document.documentElement.dataset.simple;
}
/** Applies the saved choice; called once from main.tsx before the first render. */
export function initSimpleMode() {
  apply();
}
export function setSimple(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
  apply();
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useSimpleMode(): [boolean, (on: boolean) => void] {
  const simple = useSyncExternalStore(subscribe, isSimple, () => true);
  return [simple, useCallback((on: boolean) => setSimple(on), [])];
}

/** The menu groups for the current mode: in the simple one, only the essential pages (and no empty group). */
export function navGroupsFor(simple: boolean): NavGroup[] {
  if (!simple) return NAV_GROUPS;
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.essential) })).filter((g) => g.items.length > 0);
}
export function useNavGroups(): NavGroup[] {
  const [simple] = useSimpleMode();
  return navGroupsFor(simple);
}
