import type { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  BookOpenText,
  CalendarDays,
  Feather,
  GitFork,
  GraduationCap,
  Highlighter,
  House,
  Library,
  List,
  Link2,
  MessageSquareQuote,
  Music,
  Newspaper,
  NotebookPen,
  Palette,
  PlaySquare,
  Share2,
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
  'verse-list-generator.html': '/listas-de-versiculos',
  'daily-crossrefs.html': '/maratona-tsk',
  'tcr-chain.html': '/cadeia-thompson',
  'commentary.html': '/comentario',
  'commentary-ranking.html': '/comentario/mais-comentados',
  'study-library.html': '/biblioteca',
  'escola-sabatina.html': '/escola-sabatina',
  'biblia.html': '/biblia',
  'mark-bible.html': '/marcar',
  'highlight-ranking.html': '/palavras/ranking',
};

/** Routes whose page is now native React. */
export const NATIVE_ROUTES = new Set(['/componentes-nyx', '/cadeia-thompson', '/temas-nave-torrey', '/temas-dicionarios', '/temas-biblioteca', '/referencias', '/listas-de-versiculos', '/comentario', '/maratona-tsk', '/comentario/mais-comentados', '/palavras/ranking']);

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
  /** What the group is for, in one line (home page tiles). */
  summary: string;
  icon: LucideIcon;
  /** Where the group's own icon leads (collapsed menu, phone tab bar). */
  to: string;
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
    label: 'Estudar',
    summary: 'Versículo a versículo, lição da semana, referências e comentários',
    icon: BookOpen,
    to: '/biblia',
    items: [
      {
        title: 'Estudar versículo a versículo',
        description: 'Versões, original, referências, comentário, vídeos e livros de cada versículo',
        to: '/biblia',
        icon: BookOpen,
        keywords: 'ler capitulo passagem estudo',
      },
    
      {
        title: 'Lição desta semana',
        description: 'Estudo diário da lição, com textos bíblicos e notas',
        to: '/escola-sabatina',
        icon: CalendarDays,
        keywords: 'licao sabbath school trimestre semana',
      },
    
      {
        title: 'Explorar referências',
        description: 'Rede de referências cruzadas a partir de um versículo',
        to: '/referencias',
        icon: GitFork,
        keywords: 'crossrefs cruzadas rede',
      },
      {
        title: 'Gerar listas de versículos',
        description: 'Expandir capítulos e intervalos em referências, uma por linha',
        to: '/listas-de-versiculos',
        icon: List,
        keywords: 'lista referencias copiar capitulo intervalo',
      },
      {
        title: 'Cadeia Thompson',
        description: 'Seguir os tópicos Thompson em profundidade',
        to: '/cadeia-thompson',
        icon: Link2,
        keywords: 'tcr topicos chain',
      },
      {
        title: 'Temas Nave e Torrey',
        description: 'Escolher versículos por tema e subtema',
        to: '/temas-nave-torrey',
        icon: BookMarked,
        keywords: 'nave torrey topical bible temas subtemas',
      },
      {
        title: 'Temas dos dicionários',
        description: 'Entradas do Easton, Smith e ISBE como temas',
        to: '/temas-dicionarios',
        icon: BookOpenText,
        keywords: 'easton smith isbe dicionario enciclopedia',
      },
      {
        title: 'Temas da biblioteca',
        description: 'Versículos citados por livros, revistas e vídeos',
        to: '/temas-biblioteca',
        icon: Library,
        keywords: 'biblioteca livros revistas videos dissertacoes temas',
      },
    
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
    label: 'Memorizar',
    summary: 'Prática livre, listas de versículos e a maratona TSK',
    icon: NotebookPen,
    to: '/pratica',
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
    label: 'Biblioteca',
    summary: 'Livros, revistas, vídeos, áudios e redes sociais que citam a Bíblia',
    icon: Library,
    to: '/biblioteca',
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
      { title: 'Redes sociais', description: 'Posts e reels que citam a Bíblia', to: '/biblioteca?collection=social', icon: Share2, keywords: 'instagram facebook posts reels' },
      { title: 'Poesia', description: 'Poemas e hinos', to: '/biblioteca?collection=poetry', icon: Feather },
      { title: 'Letras de músicas', description: 'Letras e referências', to: '/biblioteca?collection=music', icon: Music },
    ],
  },
  {
    label: 'Palavras',
    summary: 'Marcar palavras por cor e ver os versículos mais destacados',
    icon: Highlighter,
    to: '/marcar',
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
  if ((want ?? null) !== (have ?? null)) return false;
  if (path === '/comentario') {
    return (new URLSearchParams(query).get('source') === 'andrews') ===
      (new URLSearchParams(search).get('source') === 'andrews');
  }
  return true;
}

export const BIBLE_ICON = BookOpen;
export const BOOKMARK_ICON = BookMarked;

/** The menu group the current page belongs to. */
export function groupOf(pathname: string, search: string): NavGroup | undefined {
  return NAV_GROUPS.find((g) => g.items.some((item) => isActive(item, pathname, search))) ??
    NAV_GROUPS.find((g) => g.items.some((item) => item.to.split('?')[0] === pathname));
}
