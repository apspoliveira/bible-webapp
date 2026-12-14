import type { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  BookOpenText,
  CalendarDays,
  Captions,
  Feather,
  GitFork,
  GraduationCap,
  Highlighter,
  House,
  Library,
  Link2,
  MessageSquareQuote,
  Music,
  Newspaper,
  NotebookPen,
  Palette,
  PlaySquare,
  ScrollText,
  TrendingUp,
  Zap,
} from 'lucide-react';

/**
 * Pages still implemented by the legacy HTML (shown inside the shell) and
 * pages already rewritten in React. Both live under one URL scheme so links
 * keep working while pages migrate one at a time.
 */
export const LEGACY_TO_ROUTE: Record<string, string> = {
  'index.html': '/pratica',
  'crossrefs.html': '/referencias',
  'daily-crossrefs.html': '/maratona-tsk',
  'tcr-chain.html': '/cadeia-thompson',
  'commentary.html': '/comentario',
  'commentary-ranking.html': '/comentario/mais-comentados',
  'study-library.html': '/biblioteca',
  'escola-sabatina.html': '/escola-sabatina',
  'biblia.html': '/biblia',
  'transcricoes.html': '/transcricoes',
  'artigo-captura.html': '/artigos',
  'mark-bible.html': '/marcar',
  'highlight-ranking.html': '/palavras/ranking',
};

/** Routes whose page is now native React. */
export const NATIVE_ROUTES = new Set(['/maratona-tsk', '/comentario/mais-comentados', '/palavras/ranking']);

/** Turns a legacy page URL (any origin-relative form) into an app route. */
export function routeForLegacyHref(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  const file = url.pathname.split('/').pop() || 'index.html';
  const route = LEGACY_TO_ROUTE[file.toLowerCase()];
  return route ? route + url.search + url.hash : null;
}

export interface NavItem {
  title: string;
  description: string;
  to: string;
  icon: LucideIcon;
  /** Extra words that should match in the command palette. */
  keywords?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const HOME: NavItem = {
  title: 'Início',
  description: 'Ponto de partida e atalhos',
  to: '/',
  icon: House,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Escola Sabatina',
    items: [
      {
        title: 'Lição desta semana',
        description: 'Estudo diário da lição, com textos bíblicos e notas',
        to: '/escola-sabatina',
        icon: CalendarDays,
        keywords: 'licao sabbath school trimestre semana',
      },
    ],
  },
  {
    label: 'Bíblia',
    items: [
      {
        title: 'Estudar versículo a versículo',
        description: 'Versões, original, referências, comentário, vídeos e livros de cada versículo',
        to: '/biblia',
        icon: BookOpen,
        keywords: 'ler capitulo passagem estudo',
      },
    ],
  },
  {
    label: 'Transcrições',
    items: [
      {
        title: 'Importar transcrições',
        description: 'Transcrições de vídeos do YouTube',
        to: '/transcricoes',
        icon: Captions,
        keywords: 'youtube legendas',
      },
      {
        title: 'Importar artigos',
        description: 'Artigos de sites adventistas, um a um ou em lote',
        to: '/artigos',
        icon: Newspaper,
        keywords: 'artigos sites revista adventist review hope channel novo tempo captura',
      },
    ],
  },
  {
    label: 'Memorizar',
    items: [
      {
        title: 'Prática de memorização',
        description: 'Versículos, ficheiros .md e prática livre',
        to: '/pratica',
        icon: NotebookPen,
        keywords: 'decorar praticar versiculo md',
      },
      {
        title: 'Maratona TSK',
        description: 'Catálogo e cartões de referências cruzadas',
        to: '/maratona-tsk',
        icon: Zap,
        keywords: 'cartoes flashcards treasury',
      },
    ],
  },
  {
    label: 'Referências',
    items: [
      {
        title: 'Explorar referências',
        description: 'Rede de referências cruzadas a partir de um versículo',
        to: '/referencias',
        icon: GitFork,
        keywords: 'crossrefs cruzadas rede',
      },
      {
        title: 'Cadeia Thompson',
        description: 'Seguir os tópicos Thompson em profundidade',
        to: '/cadeia-thompson',
        icon: Link2,
        keywords: 'tcr topicos chain',
      },
    ],
  },
  {
    label: 'Comentários',
    items: [
      {
        title: 'Comentário adventista',
        description: 'Comentário bíblico por versículo',
        to: '/comentario',
        icon: MessageSquareQuote,
        keywords: 'sda commentary',
      },
      {
        title: 'Andrews Bible Commentary',
        description: 'Comentário bíblico Andrews por versículo (AT)',
        to: '/comentario?source=andrews',
        icon: MessageSquareQuote,
        keywords: 'andrews study bible commentary',
      },
      {
        title: 'Versículos mais comentados',
        description: 'Ranking por volume de comentário',
        to: '/comentario/mais-comentados',
        icon: TrendingUp,
        keywords: 'ranking',
      },
    ],
  },
  {
    label: 'Biblioteca',
    items: [
      { title: 'Livros de estudo', description: 'Livros e guias de estudo', to: '/biblioteca', icon: Library },
      { title: 'Escola Sabatina', description: 'Lições da Escola Sabatina (1996–2026)', to: '/biblioteca?collection=sabbath', icon: BookOpen, keywords: 'lições sabbath school trimestres' },
      {
        title: 'Espírito de Profecia',
        description: 'Obras de Ellen G. White',
        to: '/biblioteca?collection=prophecy',
        icon: BookOpenText,
        keywords: 'ellen white egw',
      },
      { title: 'Revistas', description: 'Revistas e periódicos', to: '/biblioteca?collection=magazine', icon: Newspaper },
      {
        title: 'Dissertações',
        description: 'Teses e trabalhos académicos',
        to: '/biblioteca?collection=dissertation',
        icon: GraduationCap,
      },
      {
        title: 'Literatura cristã',
        description: 'Obras de literatura cristã',
        to: '/biblioteca?collection=literature',
        icon: ScrollText,
      },
      { title: 'Vídeos e áudios', description: 'Sermões, podcasts e transcrições', to: '/biblioteca?collection=youtube', icon: PlaySquare },
      { title: 'Poesia', description: 'Poemas e hinos', to: '/biblioteca?collection=poetry', icon: Feather },
      { title: 'Letras de músicas', description: 'Letras e referências', to: '/biblioteca?collection=music', icon: Music },
    ],
  },
  {
    label: 'Palavras',
    items: [
      {
        title: 'Marcar palavras',
        description: 'Marcações por cor na Bíblia',
        to: '/marcar',
        icon: Highlighter,
        keywords: 'mark cores',
      },
      {
        title: 'Ranking de palavras a cores',
        description: 'Versículos com mais palavras destacadas',
        to: '/palavras/ranking',
        icon: Palette,
        keywords: 'highlight cores',
      },
    ],
  },
];

/** Collections shown as quick links on the home page. */
export const COLLECTIONS: NavItem[] = NAV_GROUPS.find((g) => g.label === 'Biblioteca')!.items.filter(
  (item) => item.to.startsWith('/biblioteca') || item.to === '/escola-sabatina',
);

export const ALL_ITEMS: NavItem[] = [HOME, ...NAV_GROUPS.flatMap((g) => g.items)];

/** Is `item` the page currently shown? Collections compare the query too. */
export function isActive(item: NavItem, pathname: string, search: string): boolean {
  const [path, query = ''] = item.to.split('?');
  if (path === '/') return pathname === '/';
  if (pathname !== path) return false;
  const want = new URLSearchParams(query).get('collection');
  const have = new URLSearchParams(search).get('collection');
  return (want ?? null) === (have ?? null);
}

export const BIBLE_ICON = BookOpen;
export const BOOKMARK_ICON = BookMarked;
