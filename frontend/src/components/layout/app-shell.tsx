import { CONTENT_ID } from '@/lib/scroll';
import { useStaleServerNotice } from '@/lib/stale-server';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import { restorePanelScroll, restoreScroll, saveScroll } from '@/lib/page-state';
import { Toaster } from 'sonner';
import { AREA_KEY, ALL_ITEMS, HOME, groupOf, isActive } from '@/lib/routes';
import { useTheme } from '@/lib/theme';
import { Sidebar } from './sidebar';
import { MobileTabbar, MobileTopbar } from './mobile';

// each area of the app has its own tone (src/index.css, [data-area]); the home page has none

export function AppShell() {
  useStaleServerNotice();
  const { pathname, search } = useLocation();
  const { theme } = useTheme();
  const mainRef = useRef<HTMLElement>(null);
  const firstRoute = useRef(true);
  const { key } = useLocation();
  const navigationType = useNavigationType();
  const lastKey = useRef(key);

  // «Voltar» returns to the screen as it was: remember where each history entry was scrolled, put it back on POP
  useEffect(() => {
    const onScroll = () => saveScroll(lastKey.current);
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
  useLayoutEffect(() => {
    lastKey.current = key; // before the browser reports the scroll the new page caused
  }, [key]);
  const cancelRestore = useRef<() => void>(undefined);
  useEffect(() => {
    // a page that rewrites its own address (replace) must not stop a restore that is under way
    if (navigationType !== 'REPLACE') cancelRestore.current?.();
    if (navigationType === 'POP') {
      cancelRestore.current = restoreScroll(key);
      return;
    }
    document.getElementById(CONTENT_ID)?.scrollTo({ top: 0 });
    if (navigationType === 'PUSH' && !window.location.search) cancelRestore.current = restorePanelScroll();
  }, [key, navigationType]);

  useEffect(() => {
    const item = ALL_ITEMS.find((it) => isActive(it, pathname, search));
    if (item) document.title = item === HOME ? 'Estudo bíblico' : `${item.title} · Estudo bíblico`;
    if (firstRoute.current) {
      firstRoute.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname, search]);

  return (
    <div className="flex h-dvh overflow-hidden" data-area={AREA_KEY[groupOf(pathname, search)?.label ?? ''] ?? 'inicio'}>
      <a
        href={`#${CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Saltar para o conteúdo
      </a>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopbar />
        <main ref={mainRef} tabIndex={-1} id={CONTENT_ID} className="relative min-h-0 flex-1 overflow-y-auto pb-[3.625rem] sm:pr-[var(--study-panel,0px)] lg:pb-0">
          <Outlet />
        </main>
        <MobileTabbar />
      </div>
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </div>
  );
}
