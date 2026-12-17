import { lazy, StrictMode, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useParams } from 'react-router';
import { AppShell } from '@/components/layout/app-shell';
import { CommandPaletteProvider } from '@/components/layout/command-palette';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/lib/theme';
import { HomePage } from '@/pages/home';
import { LEGACY_PAGES, LegacyPage } from '@/pages/legacy-page';
import { COLLECTION_SLUGS, OLD_ROUTES } from '@/lib/routes';
import { NotFoundPage } from '@/pages/not-found';
import { Loading } from '@/components/page';

// Heavier pages load on demand, so the home page opens quickly.
const TskMarathonPage = lazy(() => import('@/pages/tsk-marathon').then((m) => ({ default: m.TskMarathonPage })));
const HighlightRankingPage = lazy(() => import('@/pages/rankings').then((m) => ({ default: m.HighlightRankingPage })));
const CommentaryRankingPage = lazy(() => import('@/pages/rankings').then((m) => ({ default: m.CommentaryRankingPage })));

const ThompsonChainPage = lazy(() => import('@/pages/thompson-chain').then((m) => ({ default: m.ThompsonChainPage })));
const CrossrefsPage = lazy(() => import('@/pages/crossrefs').then((m) => ({ default: m.CrossrefsPage })));
const VerseListsPage = lazy(() => import('@/pages/verse-lists').then((m) => ({ default: m.VerseListsPage })));
const CommentaryPage = lazy(() => import('@/pages/commentary').then((m) => ({ default: m.CommentaryPage })));
const ThemesPage = lazy(() => import('@/pages/themes').then((m) => ({ default: m.ThemesPage })));
const PracticePage = lazy(() => import('@/pages/practice').then((m) => ({ default: m.PracticePage })));
const MarkWordsPage = lazy(() => import('@/pages/mark-words').then((m) => ({ default: m.MarkWordsPage })));
const LibraryPage = lazy(() => import('@/pages/library').then((m) => ({ default: m.LibraryPage })));
const HubPage = lazy(() => import('@/pages/hub').then((m) => ({ default: m.HubPage })));
const NyxPage = lazy(() => import('@/pages/nyx').then((m) => ({ default: m.NyxPage })));

// Loading a page's code when the pointer or focus reaches a link to it, so the click opens it at once.
const PREFETCH: Record<string, () => Promise<unknown>> = {
  '/praticar/maratona-tsk': () => import('@/pages/tsk-marathon'),
  '/estudar/marcar/ranking': () => import('@/pages/rankings'),
  '/estudar/comentario/mais-comentados': () => import('@/pages/rankings'),
  '/temas/cadeia-thompson': () => import('@/pages/thompson-chain'),
  '/estudar/referencias': () => import('@/pages/crossrefs'),
  '/praticar/listas-de-versiculos': () => import('@/pages/verse-lists'),
  '/estudar/comentario': () => import('@/pages/commentary'),
  '/temas/procurar': () => import('@/pages/themes'),
  '/praticar/memorizar': () => import('@/pages/practice'),
  '/temas': () => import('@/pages/hub'),
  '/praticar': () => import('@/pages/hub'),
  '/estudar/marcar': () => import('@/pages/mark-words'),
  '/biblioteca': () => import('@/pages/library'),
  '/estudar': () => import('@/pages/hub'),
};
const prefetched = new Set<string>();
function prefetchFor(target: EventTarget | null) {
  const link = target instanceof Element ? target.closest('a[href^="/app/"]') : null;
  if (!link) return;
  const path = link.getAttribute('href')!.slice('/app'.length).split(/[?#]/)[0].replace(/\/$/, '') || '/';
  const load = PREFETCH[path];
  if (load && !prefetched.has(path)) {
    prefetched.add(path);
    load().catch(() => prefetched.delete(path));
  }
}
document.addEventListener('pointerover', (e) => prefetchFor(e.target), { passive: true });
document.addEventListener('focusin', (e) => prefetchFor(e.target), { passive: true });

const page = (node: ReactNode) => <Suspense fallback={<Loading>A abrir…</Loading>}>{node}</Suspense>;
import './index.css';
import { applyReading } from '@/lib/reading';

applyReading();

/** Redirect to another route, keeping the query and the hash. */
function KeepQuery({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={to + search + hash} replace />;
}

/** /biblioteca/<coleção> → the catalogue of that collection; an unknown name falls back to the whole library. */
function CollectionRedirect() {
  const { colecao = '' } = useParams();
  const id = COLLECTION_SLUGS[colecao];
  return <Navigate to={id !== undefined ? `/biblioteca?collection=${id}` : '/biblioteca'} replace />;
}

/** The entry page of a menu area, unless the address carries a query: those are links to the tool that used to live here. */
function HubOrRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return search ? <Navigate to={to + search + hash} replace /> : page(<HubPage />);
}

function Providers() {
  return (
    <CommandPaletteProvider>
      <TooltipProvider delayDuration={300}>
        <Outlet />
      </TooltipProvider>
    </CommandPaletteProvider>
  );
}


const router = createBrowserRouter(
  [
    {
      element: <Providers />,
      children: [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <HomePage /> },
            { path: 'componentes-nyx', element: page(<NyxPage />) },
            { path: 'estudar', element: page(<HubPage />) },
            { path: 'praticar', element: <HubOrRedirect to="/praticar/memorizar" /> },
            { path: 'praticar/memorizar', element: page(<PracticePage />) },
            { path: 'estudar/marcar', element: page(<MarkWordsPage />) },
            { path: 'biblioteca', element: page(<LibraryPage />) },
            { path: 'biblioteca/:colecao', element: <CollectionRedirect /> },
            { path: 'estudar/comentario', element: page(<CommentaryPage />) },
            { path: 'praticar/listas-de-versiculos', element: page(<VerseListsPage />) },
            { path: 'estudar/referencias', element: page(<CrossrefsPage />) },
            { path: 'temas/cadeia-thompson', element: page(<ThompsonChainPage />) },
            { path: 'temas', element: <HubOrRedirect to="/temas/procurar" /> },
            { path: 'temas/procurar', element: page(<ThemesPage />) },
            // the three earlier theme pages live on as filters of the single one
            { path: 'temas-nave-torrey', element: <Navigate to="/temas/procurar?fonte=nave" replace /> },
            { path: 'temas-dicionarios', element: <Navigate to="/temas/procurar?fonte=dicionarios" replace /> },
            { path: 'temas-biblioteca', element: <Navigate to="/temas/procurar?fonte=biblioteca" replace /> },
            { path: 'praticar/maratona-tsk', element: page(<TskMarathonPage />) },
            { path: 'estudar/marcar/ranking', element: page(<HighlightRankingPage />) },
            { path: 'estudar/comentario/mais-comentados', element: page(<CommentaryRankingPage />) },
            {
              // Pages not yet rewritten in React share one persistent iframe.
              element: <LegacyPage />,
              children: Object.keys(LEGACY_PAGES).map((route) => ({ path: route.slice(1) })),
            },
            // the earlier addresses (before the pages were grouped) keep working: bookmarks, saved links, the legacy pages
            ...Object.entries(OLD_ROUTES).map(([from, to]) => ({ path: from.slice(1), element: <KeepQuery to={to} /> })),
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ],
  { basename: '/app' },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>,
);

// Offline cache shared with the legacy pages (../sw.js, scope /).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Service worker não registado:', error));
  });
}
