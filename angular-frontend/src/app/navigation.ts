import type { IconName } from './icons';
import { rootUrl } from './shared-data';

export interface NavItem {
  title: string;
  description: string;
  href: string;
  icon: IconName;
  /** Extra words that should match in the search. */
  keywords?: string;
  /** Needs the local server, so it is left out of the Android app. */
  serverOnly?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

/** Existing pages shown whole inside the shell: `?abrir=<name>` opens `<name>.html`. */
const TOOL_PAGES = new Set([
  'index', 'crossrefs', 'tcr-chain', 'study-library', 'escola-sabatina', 'biblia', 'transcricoes',
  'mark-bible', 'daily-crossrefs', 'commentary-ranking', 'highlight-ranking',
]);

/** Pages rewritten in Angular, or with their own view. */
const VIEWS: Record<string, string> = {
  commentary: 'comentario',
  'daily-crossrefs': 'maratona',
  'commentary-ranking': 'comentarios',
  'highlight-ranking': 'palavras',
};

export const HOME: NavItem = { title: 'Início', description: 'Ponto de partida e atalhos', href: '?view=inicio', icon: 'house' };

const library = (collection: string): string => '?abrir=study-library&collection=' + collection;

const groups: NavGroup[] = [
  { title: 'Escola Sabatina', items: [
    { title: 'Lição desta semana', description: 'Estudo diário da lição, com textos bíblicos e notas', href: '?abrir=escola-sabatina', icon: 'calendar-days', keywords: 'sabbath school trimestre' },
  ] },
  { title: 'Bíblia', items: [
    { title: 'Estudar versículo a versículo', description: 'Versões, original, referências, comentário, vídeos e livros de cada versículo', href: '?abrir=biblia', icon: 'book-open', keywords: 'ler capítulo passagem estudo' },
  ] },
  { title: 'Transcrições', items: [
    { title: 'Importar transcrições', description: 'Transcrições de vídeos do YouTube', href: '?abrir=transcricoes', icon: 'captions', keywords: 'youtube legendas', serverOnly: true },
  ] },
  { title: 'Memorizar', items: [
    { title: 'Prática de memorização', description: 'Versículos, ficheiros .md e prática livre', href: '?abrir=index', icon: 'notebook-pen', keywords: 'decorar praticar' },
    { title: 'Maratona TSK', description: 'Catálogo e cartões de referências cruzadas', href: '?view=maratona', icon: 'zap', keywords: 'cartões flashcards treasury' },
  ] },
  { title: 'Referências', items: [
    { title: 'Explorar referências', description: 'Rede de referências cruzadas a partir de um versículo', href: '?abrir=crossrefs', icon: 'git-fork', keywords: 'crossrefs cruzadas rede' },
    { title: 'Cadeia Thompson', description: 'Seguir os tópicos Thompson em profundidade', href: '?abrir=tcr-chain', icon: 'link-2', keywords: 'tcr tópicos chain' },
  ] },
  { title: 'Comentários', items: [
    { title: 'Comentário adventista', description: 'Comentário bíblico por versículo', href: '?view=comentario', icon: 'message-square-quote', keywords: 'sda commentary' },
    { title: 'Andrews Bible Commentary', description: 'Comentário bíblico Andrews por versículo', href: '?view=comentario&source=andrews', icon: 'message-square-quote' },
    { title: 'Versículos mais comentados', description: 'Ranking por volume de comentário', href: '?view=comentarios', icon: 'trending-up', keywords: 'ranking' },
  ] },
  { title: 'Biblioteca', items: [
    { title: 'Livros de estudo', description: 'Livros e guias de estudo', href: '?abrir=study-library', icon: 'library' },
    { title: 'Escola Sabatina', description: 'Arquivo de lições e guias de estudo', href: library('sabbath'), icon: 'book-open', keywords: 'lições arquivo trimestres' },
    { title: 'Espírito de Profecia', description: 'Obras de Ellen G. White', href: library('prophecy'), icon: 'book-open-text', keywords: 'ellen white egw' },
    { title: 'Revistas', description: 'Revistas e periódicos', href: library('magazine'), icon: 'newspaper' },
    { title: 'Dissertações', description: 'Teses e trabalhos académicos', href: library('dissertation'), icon: 'graduation-cap' },
    { title: 'Literatura cristã', description: 'Obras de literatura cristã', href: library('literature'), icon: 'scroll-text' },
    { title: 'Vídeos e áudios', description: 'Sermões, podcasts e transcrições', href: library('youtube'), icon: 'play', keywords: 'youtube' },
    { title: 'Poesia', description: 'Poemas e hinos', href: library('poetry'), icon: 'feather' },
    { title: 'Letras de músicas', description: 'Letras e referências', href: library('music'), icon: 'music' },
  ] },
  { title: 'Palavras', items: [
    { title: 'Marcar palavras', description: 'Marcações por cor na Bíblia', href: '?abrir=mark-bible', icon: 'highlighter', keywords: 'cores' },
    { title: 'Ranking de palavras a cores', description: 'Versículos com mais palavras destacadas', href: '?view=palavras', icon: 'palette', keywords: 'highlight' },
  ] },
];

export function navGroups(native = Boolean(window.Capacitor?.isNativePlatform?.())): NavGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !native || !item.serverOnly) }))
    .filter((group) => group.items.length);
}

/** The existing page that `?abrir=` asks for, or null when it is not one of ours. */
export function toolUrl(search: string, hash = ''): string | null {
  const params = new URLSearchParams(search);
  const page = params.get('abrir');
  if (!page || !TOOL_PAGES.has(page)) return null;
  params.delete('abrir');
  const url = new URL(page + '.html', rootUrl);
  url.search = params.toString();
  url.hash = hash;
  return url.href;
}

/** Address inside this app for an existing page, or null if it has none. */
export function shellHref(href: string): string | null {
  const url = new URL(href, rootUrl);
  if (url.origin !== rootUrl.origin || !url.pathname.startsWith(rootUrl.pathname)) return null;
  const page = /^([a-z-]+)\.html$/.exec(url.pathname.slice(rootUrl.pathname.length))?.[1];
  if (!page) return null;
  const rest = url.searchParams.toString();
  // The rewritten rankings and marathon take no parameters; a link with some needs the original.
  if (VIEWS[page] && (page === 'commentary' || !rest)) return '?view=' + VIEWS[page] + (rest ? '&' + rest : '');
  if (!TOOL_PAGES.has(page)) return null;
  return '?abrir=' + page + (rest ? '&' + rest : '') + url.hash;
}

/** Is `item` the page shown at `search`? */
export function isActive(item: NavItem, search: string): boolean {
  const want = new URLSearchParams(item.href);
  const have = new URLSearchParams(search);
  if (!have.has('view') && !have.has('abrir')) return false;
  const source = (params: URLSearchParams): string => params.get('source') === 'andrews' ? 'andrews' : '';
  return ['view', 'abrir'].every((key) => want.get(key) === have.get(key)) &&
    (want.get('abrir') !== 'study-library' || want.get('collection') === have.get('collection')) &&
    (want.get('view') !== 'comentario' || source(want) === source(have));
}

export function plain(value: string): string {
  return value.toLocaleLowerCase('pt').normalize('NFD').replace(/[̀-ͯ]/g, '');
}
