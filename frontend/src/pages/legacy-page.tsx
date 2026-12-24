import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Breadcrumbs } from '@/components/page';
import { ALL_ITEMS, LEGACY_TO_ROUTE, NATIVE_ROUTES, routeForLegacyHref } from '@/lib/routes';

window.__BIBLIA_SHELL__ = true;

/** Legacy pages that still render inside the shell: route -> HTML file. */
/** Native pages whose legacy version stays reachable (it has features not yet ported). */
const LEGACY_ALSO: Record<string, string> = { '/estudar/referencias/completas': 'crossrefs.html', '/estudar/comentario/completo': 'commentary.html', '/biblioteca/ler': 'study-library.html' };

export const LEGACY_PAGES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(LEGACY_TO_ROUTE)
      .filter(([, route]) => !NATIVE_ROUTES.has(route))
      .map(([file, route]) => [route, file]),
  ),
  ...LEGACY_ALSO,
};

/**
 * Shows a page that is still implemented in the legacy HTML. The page runs
 * in a same-origin iframe; src/js/app-shell.js detects it, hides its own
 * navigation and posts `biblia:location` whenever its URL changes, so the
 * app URL, title and back button stay in step with what is on screen.
 * One iframe serves every legacy route (it is the parent route's element),
 * so a link followed inside the frame is never loaded a second time.
 */
export function LegacyPage() {
  const location = useLocation();
  const file = LEGACY_PAGES[location.pathname] ?? 'index.html';
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);
  const wanted = `/${file}${location.search}${location.hash}`;
  // The first page is the iframe's src. Later app navigation replaces the
  // frame's location (no extra history entry: the router already pushed one);
  // when the change came from inside the frame, the frame is already there.
  const [initialSrc] = useState(wanted);
  const lastFromFrame = useRef<string | null>(initialSrc);

  useEffect(() => {
    if (lastFromFrame.current === wanted) return;
    lastFromFrame.current = wanted;
    setLoading(true);
    const frame = frameRef.current?.contentWindow;
    if (frame) frame.location.replace(wanted);
  }, [wanted]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as { type?: string; href?: string; title?: string };
      if (data?.type === 'biblia:navigate' && data.href) {
        // A link clicked inside the page: the router adds the history entry.
        const target = routeForLegacyHref(data.href);
        if (target) navigate(target);
        else frameRef.current?.contentWindow?.location.assign(data.href);
        return;
      }
      if (data?.type !== 'biblia:location' || !data.href) return;
      setLoading(false);
      const url = new URL(data.href);
      const own = LEGACY_ALSO[location.pathname];
      // The legacy twin of a native page keeps its own URL.
      const route = own && url.pathname.endsWith(`/${own}`) ? location.pathname + url.search + url.hash : routeForLegacyHref(data.href);
      if (!route) return;
      lastFromFrame.current = `${url.pathname}${url.search}${url.hash}`;
      if (data.title) document.title = `${data.title} · Estudo bíblico`;
      const current = `${location.pathname}${location.search}${location.hash}`;
      // replace: the iframe's own navigation already added a history entry.
      if (route !== current) navigate(route, { replace: true });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [location.pathname, location.search, location.hash, navigate]);

  return (
    <div className="absolute inset-x-0 top-0 bottom-[58px] flex flex-col lg:bottom-0">
      {/* the same «where am I» line as the native pages, outside the frame */}
      <div className="shrink-0 border-b border-border bg-background px-4 pt-2 sm:px-6 lg:px-10">
        <Breadcrumbs title={ALL_ITEMS.find((it) => it.to === location.pathname)?.title ?? 'Página'} />
      </div>
      <div className="relative min-h-0 flex-1">
      {loading && (
        <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-primary-soft" role="progressbar" aria-label="A carregar a página">
          <div className="h-full w-1/3 animate-[loading-bar_1.1s_ease-in-out_infinite] bg-primary" />
        </div>
      )}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- the pages are our own and need scripts and same-origin access; the sandbox is only there to block top navigation */}
      <iframe
        ref={frameRef}
        src={initialSrc}
        title={document.title}
        // Same-origin legacy pages need scripts, forms, downloads and popups; the sandbox still stops them
        // from navigating the app window (allow-top-navigation is left out on purpose).
        allow="fullscreen" sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
        onLoad={() => setLoading(false)}
        className="block size-full border-0 bg-background"
      />
      </div>
    </div>
  );
}
