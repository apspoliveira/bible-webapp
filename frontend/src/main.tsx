import { lazy, StrictMode, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import { AppShell } from '@/components/layout/app-shell';
import { CommandPaletteProvider } from '@/components/layout/command-palette';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from '@/lib/theme';
import { HomePage } from '@/pages/home';
import { LEGACY_PAGES, LegacyPage } from '@/pages/legacy-page';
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
const ThemesNaveTorreyPage = lazy(() => import('@/pages/themes-nave-torrey').then((m) => ({ default: m.ThemesNaveTorreyPage })));
const ThemesDictionariesPage = lazy(() => import('@/pages/themes-dictionaries').then((m) => ({ default: m.ThemesDictionariesPage })));
const ThemesLibraryPage = lazy(() => import('@/pages/themes-library').then((m) => ({ default: m.ThemesLibraryPage })));
const NyxPage = lazy(() => import('@/pages/nyx').then((m) => ({ default: m.NyxPage })));

const page = (node: ReactNode) => <Suspense fallback={<Loading>A abrir…</Loading>}>{node}</Suspense>;
import './index.css';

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
            { path: 'comentario', element: page(<CommentaryPage />) },
            { path: 'listas-de-versiculos', element: page(<VerseListsPage />) },
            { path: 'referencias', element: page(<CrossrefsPage />) },
            { path: 'cadeia-thompson', element: page(<ThompsonChainPage />) },
            { path: 'temas-nave-torrey', element: page(<ThemesNaveTorreyPage />) },
            { path: 'temas-dicionarios', element: page(<ThemesDictionariesPage />) },
            { path: 'temas-biblioteca', element: page(<ThemesLibraryPage />) },
            { path: 'maratona-tsk', element: page(<TskMarathonPage />) },
            { path: 'palavras/ranking', element: page(<HighlightRankingPage />) },
            { path: 'comentario/mais-comentados', element: page(<CommentaryRankingPage />) },
            {
              // Pages not yet rewritten in React share one persistent iframe.
              element: <LegacyPage />,
              children: Object.keys(LEGACY_PAGES).map((route) => ({ path: route.slice(1) })),
            },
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
