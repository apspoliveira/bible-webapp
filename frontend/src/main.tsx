import { initBibleStyle } from '@/components/layout/appearance';
import { initSimpleMode } from '@/lib/simple-mode';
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
const MyStudyPage = lazy(() => import('@/pages/my-study').then((m) => ({ default: m.MyStudyPage })));
const MeditatePage = lazy(() => import('@/pages/meditate').then((m) => ({ default: m.MeditatePage })));
const NgramsPage = lazy(() => import('@/pages/ngrams').then((m) => ({ default: m.NgramsPage })));
const HighlightRankingPage = lazy(() => import('@/pages/rankings').then((m) => ({ default: m.HighlightRankingPage })));
const CommentaryRankingPage = lazy(() => import('@/pages/rankings').then((m) => ({ default: m.CommentaryRankingPage })));

const ThompsonChainPage = lazy(() => import('@/pages/thompson-chain').then((m) => ({ default: m.ThompsonChainPage })));
const CrossrefsPage = lazy(() => import('@/pages/crossrefs').then((m) => ({ default: m.CrossrefsPage })));
const WrittenPage = lazy(() => import('@/pages/written').then((m) => ({ default: m.WrittenPage })));
const QuizPage = lazy(() => import('@/pages/quiz').then((m) => ({ default: m.QuizPage })));
const MemorizeDayPage = lazy(() => import('@/pages/memorize-day').then((m) => ({ default: m.MemorizeDayPage })));
const SongLyricsPage = lazy(() => import('@/pages/song-lyrics').then((m) => ({ default: m.SongLyricsPage })));
const VerseListsPage = lazy(() => import('@/pages/verse-lists').then((m) => ({ default: m.VerseListsPage })));
const CommentaryPage = lazy(() => import('@/pages/commentary').then((m) => ({ default: m.CommentaryPage })));
const ThemesPage = lazy(() => import('@/pages/themes').then((m) => ({ default: m.ThemesPage })));
const PracticePage = lazy(() => import('@/pages/practice').then((m) => ({ default: m.PracticePage })));
const MarkWordsPage = lazy(() => import('@/pages/mark-words').then((m) => ({ default: m.MarkWordsPage })));
const LibraryPage = lazy(() => import('@/pages/library').then((m) => ({ default: m.LibraryPage })));
const BeliefsPage = lazy(() => import('@/pages/beliefs').then((m) => ({ default: m.BeliefsPage })));
const EschatologyPage = lazy(() => import('@/pages/eschatology').then((m) => ({ default: m.EschatologyPage })));
const TheologyLibraryPage = lazy(() => import('@/pages/theology-library').then((m) => ({ default: m.TheologyLibraryPage })));
const MessageIdeasPage = lazy(() => import('@/pages/message-ideas').then((m) => ({ default: m.MessageIdeasPage })));
const BackupPage = lazy(() => import('@/pages/backup').then((m) => ({ default: m.BackupPage })));
const HubPage = lazy(() => import('@/pages/hub').then((m) => ({ default: m.HubPage })));
// the component gallery is for development only: in the production build it (and its three.js effects) is left out
const BiblePage = lazy(() => import('@/pages/bible').then((m) => ({ default: m.BiblePage })));
const PassagePage = lazy(() => import('@/pages/bible').then((m) => ({ default: m.PassagePage })));
const LessonPage = lazy(() => import('@/pages/lesson').then((m) => ({ default: m.LessonPage })));
const PassageStudyPage = lazy(() => import('@/pages/passage-study').then((m) => ({ default: m.PassageStudyPage })));
const NyxPage = import.meta.env.DEV ? lazy(() => import('@/pages/nyx').then((m) => ({ default: m.NyxPage }))) : null;

// Loading a page's code when the pointer or focus reaches a link to it, so the click opens it at once.
const PREFETCH: Record<string, () => Promise<unknown>> = {
  '/praticar/maratona-tsk': () => import('@/pages/tsk-marathon'),
  '/estudar/marcar/ranking': () => import('@/pages/rankings'),
  '/estudar/comentario/mais-comentados': () => import('@/pages/rankings'),
  '/temas/cadeia-thompson': () => import('@/pages/thompson-chain'),
  '/estudar/referencias': () => import('@/pages/crossrefs'),
  '/praticar/listas-de-versiculos': () => import('@/pages/verse-lists'),
  '/teologia/quiz': () => import('@/pages/quiz'),
  '/teologia/escrever': () => import('@/pages/written'),
  '/teologia/mensagens': () => import('@/pages/message-ideas'),
  '/estudar/comentario': () => import('@/pages/commentary'),
  '/temas/procurar': () => import('@/pages/themes'),
  '/praticar/memorizar': () => import('@/pages/practice'),
  '/praticar/dia': () => import('@/pages/memorize-day'),
  '/temas': () => import('@/pages/hub'),
  '/praticar': () => import('@/pages/hub'),
  '/teologia': () => import('@/pages/hub'),
  '/teologia/crencas': () => import('@/pages/beliefs'),
  '/teologia/biblioteca': () => import('@/pages/theology-library'),
  '/teologia/escatologia': () => import('@/pages/eschatology'),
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
  // a target that already has a query gets the incoming one added to it
  return <Navigate to={to + (to.includes('?') ? search.replace('?', '&') : search) + hash} replace />;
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


// A tab that was open before an update asks for page files that no longer exist: reload once to get the new version.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (sessionStorage.getItem('reloaded-for-update') !== '1') {
    sessionStorage.setItem('reloaded-for-update', '1');
    window.location.reload();
  }
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('reloaded-for-update'), 5000));

const router = createBrowserRouter(
  [
    {
      element: <Providers />,
      children: [
        {
          element: <AppShell />,
          children: [
            { index: true, element: <HomePage /> },
            { path: 'copia-de-seguranca', element: page(<BackupPage />) },
            { path: 'estudar/biblia', element: page(<BiblePage />) },
            { path: 'estudar/passagem', element: page(<PassagePage />) },
            { path: 'estudar/licao', element: page(<LessonPage />) },
            { path: 'estudar/estudo', element: page(<PassageStudyPage />) },
            ...(NyxPage ? [{ path: 'componentes-nyx', element: page(<NyxPage />) }] : []),
            { path: 'estudar', element: page(<HubPage />) },
            { path: 'praticar', element: <HubOrRedirect to="/praticar/memorizar" /> },
            { path: 'praticar/memorizar', element: page(<PracticePage />) },
            { path: 'biblioteca/letras', element: page(<SongLyricsPage />) },
            { path: 'praticar/dia', element: page(<MemorizeDayPage />) },
            { path: 'estudar/marcar', element: page(<MarkWordsPage />) },
            { path: 'biblioteca', element: page(<LibraryPage />) },
            { path: 'biblioteca/revistas', element: <Navigate to="/biblioteca?collection=magazine" replace /> },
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
            { path: 'teologia', element: page(<HubPage />) },
            { path: 'teologia/crencas', element: page(<BeliefsPage />) },
            { path: 'teologia/biblioteca', element: page(<TheologyLibraryPage />) },
            { path: 'teologia/escatologia', element: page(<EschatologyPage />) },
            { path: 'teologia/quiz', element: page(<QuizPage />) },
            { path: 'teologia/escrever', element: page(<WrittenPage />) },
            { path: 'estudar/meu-estudo', element: page(<MyStudyPage />) },
            { path: 'teologia/mensagens', element: page(<MessageIdeasPage />) },
            { path: 'praticar/meditar', element: page(<MeditatePage />) },
            { path: 'estudar/palavras-frequentes', element: page(<NgramsPage />) },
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

initBibleStyle();
initSimpleMode();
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
