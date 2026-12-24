import type { LucideIcon } from 'lucide-react';
import {
  BookMarked,
  BookOpen,
  BookOpenText,
  CalendarDays,
  Feather,
  GitFork,
  GraduationCap,
  PenLine,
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
  Moon,
  Hash,
  Zap, HardDriveDownload
} from 'lucide-react';

/**
 * Pages still implemented by the legacy HTML (shown inside the shell) and
 * pages already rewritten in React. Both live under one URL scheme so links
 * keep working while pages migrate one at a time.
 */
export const LEGACY_TO_ROUTE: Record<string, string> = {
  'index.html': '/praticar/memorizar',
  'crossrefs.html': '/estudar/referencias',
  'verse-list-generator.html': '/praticar/listas-de-versiculos',
  'daily-crossrefs.html': '/praticar/maratona-tsk',
  'tcr-chain.html': '/temas/cadeia-thompson',
  'commentary.html': '/estudar/comentario',
  'commentary-ranking.html': '/estudar/comentario/mais-comentados',
  'study-library.html': '/biblioteca',
  // (the catalogue; a link to a book, a passage or a search goes to the reader, see routeForLegacyHref)
  'escola-sabatina.html': '/estudar/licao',
  'biblia.html': '/estudar/biblia',
  'mark-bible.html': '/estudar/marcar',
  'highlight-ranking.html': '/estudar/marcar/ranking',
};

/** Addresses used before the pages were grouped by menu area; each still leads to the page, with its query. */
/** Readable addresses of the library collections: /biblioteca/<slug> opens /biblioteca?collection=<id>. */
export const COLLECTION_SLUGS: Record<string, string> = {
  livros: '',
  'escola-sabatina': 'sabbath',
  profecia: 'prophecy',
  revistas: 'magazine',
  dissertacoes: 'dissertation',
  literatura: 'literature',
  'videos-e-audios': 'youtube',
  'redes-sociais': 'social',
  poesia: 'poetry',
  musica: 'music',
};

export const OLD_ROUTES: Record<string, string> = {
  '/biblia': '/estudar/biblia',
  '/passagem': '/estudar/passagem',
  '/escola-sabatina': '/estudar/licao',
  '/comentario': '/estudar/comentario',
  '/comentario-completo': '/estudar/comentario/completo',
  '/comentario/mais-comentados': '/estudar/comentario/mais-comentados',
  '/referencias': '/estudar/referencias',
  '/referencias-completa': '/estudar/referencias/completas',
  '/marcar': '/estudar/marcar',
  '/palavras/ranking': '/estudar/marcar/ranking',
  '/cadeia-thompson': '/temas/cadeia-thompson',
  '/pratica': '/praticar/memorizar',
  '/maratona-tsk': '/praticar/maratona-tsk',
  '/listas-de-versiculos': '/praticar/listas-de-versiculos',
  // quiz and written answers moved from Praticar to their own area, Teologia
  '/praticar/quiz': '/teologia/quiz',
  '/praticar/escrever': '/teologia/escrever',
  // «Obras de teologia» is now part of the theological library
  '/teologia/obras': '/teologia/biblioteca',
  // the three angels are a tab of the eschatology page
  '/teologia/tres-anjos': '/teologia/escatologia?ver=tres-anjos',
};

/** Routes whose page is now native React. */
export const NATIVE_ROUTES = new Set(['/estudar/biblia', '/praticar/memorizar', '/praticar/meditar', '/praticar/dia', '/biblioteca/letras', '/temas/procurar', '/estudar/marcar', '/biblioteca', '/componentes-nyx', '/temas/cadeia-thompson', '/estudar/referencias', '/praticar/listas-de-versiculos', '/estudar/comentario', '/praticar/maratona-tsk', '/teologia/crencas', '/teologia/biblioteca', '/teologia/escatologia', '/teologia/quiz', '/teologia/escrever', '/teologia/mensagens', '/estudar/comentario/mais-comentados', '/estudar/marcar/ranking', '/estudar/palavras-frequentes', '/estudar/licao', '/estudar/meu-estudo']);

/** True when a library address only picks a collection (or a channel): the catalogue shows those. */
export function isCatalogueQuery(params: URLSearchParams): boolean {
  return [...params.keys()].every((key) => key === 'collection' || key === 'channel');
}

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
  if (!route) return null;
  if (route === '/estudar/biblia' && url.searchParams.has('pagina')) return '/estudar/passagem' + url.search + url.hash;
  if (route === '/biblioteca' && !isCatalogueQuery(url.searchParams)) return '/biblioteca/ler' + url.search + url.hash;
  // a bare library address used to open the first collection; /biblioteca is now the entry page
  if (route === '/biblioteca' && !url.search) return '/biblioteca?collection=' + url.hash;
  return route + url.search + url.hash;
}

export interface NavItem {
  title: string;
  description: string;
  to: string;
  icon: LucideIcon;
  /** Extra words that should match in the command palette. */
  keywords?: string;
  /** Small heading in the menu and catalogue, over the items that share it. */
  section?: string;
  /** Shown in the simple mode (the default); the rest only in the full one. */
  essential?: boolean;
}

export interface NavGroup {
  label: string;
  /** Shorter name for the phone tab bar. */
  short?: string;
  /** Tools used now and then: at the end of the menu, not in the phone tab bar. */
  secondary?: boolean;
  /** What the group is for, in one line (home page tiles). */
  summary: string;
  icon: LucideIcon;
  /** Where the group's own icon leads (collapsed menu, phone tab bar). */
  to: string;
  items: NavItem[];
}

/** The colour of each menu group ([data-area] in index.css): the same on the home page and inside the pages. */
export const AREA_KEY: Record<string, string> = { 'Ler e estudar': 'estudar', Temas: 'palavras', Praticar: 'memorizar', Teologia: 'teologia', Biblioteca: 'biblioteca' };

export const HOME: NavItem = {
  title: 'Início',
  description: 'Ponto de partida e atalhos',
  to: '/',
  icon: House,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ler e estudar',
    short: 'Estudar',
    summary: 'A Bíblia versículo a versículo, a lição, referências e comentários',
    icon: BookOpen,
    to: '/estudar',
    items: [
      { essential: true, title: 'Estudar versículo a versículo', description: 'Versões, original, referências, comentário, vídeos e livros de cada versículo', to: '/estudar/biblia', icon: BookOpen, keywords: 'ler capitulo passagem estudo biblia' },
      { essential: true, title: 'Lição desta semana', description: 'Estudo diário da lição, com textos bíblicos e notas', to: '/estudar/licao', icon: CalendarDays, keywords: 'licao sabbath school trimestre semana' },
      { essential: true, title: 'O meu estudo', description: 'Temas seus, com versículos, notas, sermões e livros, resumo e notas de rodapé', to: '/estudar/meu-estudo', icon: NotebookPen, keywords: 'caderno temas notas sermoes rodape resumo pessoal' },
      { essential: true, title: 'Comentário bíblico', description: 'Comentário Adventista e Andrews, por versículo', to: '/estudar/comentario', icon: MessageSquareQuote, keywords: 'sda commentary adventista andrews study bible' },
      { title: 'Explorar referências', description: 'Rede de referências cruzadas a partir de um versículo', to: '/estudar/referencias', icon: GitFork, keywords: 'crossrefs cruzadas rede' },
      { title: 'Marcar palavras', description: 'Destacar palavras e frases com cores', to: '/estudar/marcar', icon: Highlighter, keywords: 'mark cores' },
      { title: 'Versículos mais comentados', description: 'Os mais comentados e os mais citados em cada parte da app (livros, vídeos, temas…)', to: '/estudar/comentario/mais-comentados', icon: TrendingUp, keywords: 'ranking citados frequentes videos livros revistas dicionarios temas' },
      { title: 'Palavras e expressões mais usadas', description: 'Palavras, pares e trios de palavras mais frequentes em cada fonte ou em todas', to: '/estudar/palavras-frequentes', icon: Hash, keywords: 'ngram bigram trigram frequencia palavras expressoes vocabulario' },
      { title: 'Palavras mais marcadas', description: 'Versículos com mais palavras destacadas', to: '/estudar/marcar/ranking', icon: Palette, keywords: 'highlight cores' },
    ],
  },
  {
    label: 'Temas',
    summary: 'Procurar um tema nos índices, dicionários e biblioteca',
    icon: BookMarked,
    to: '/temas',
    items: [
      { essential: true, title: 'Procurar um tema', description: 'Thompson, Nave, Torrey, dicionários e biblioteca numa só pesquisa', to: '/temas/procurar', icon: BookMarked, keywords: 'temas nave torrey dicionario easton smith isbe biblioteca subtemas' },
      { title: 'Cadeia Thompson', description: 'Seguir os tópicos Thompson em profundidade, a partir de um versículo', to: '/temas/cadeia-thompson', icon: Link2, keywords: 'tcr topicos chain' },
    ],
  },
  {
    label: 'Praticar',
    summary: 'Memorizar versículos, a maratona TSK e listas de versículos',
    icon: NotebookPen,
    to: '/praticar',
    items: [
      { title: 'Meditar um versículo', description: 'Escrever um versículo palavra a palavra em várias voltas, com ênfase, paráfrase e oração', to: '/praticar/meditar', icon: Moon, keywords: 'meditar meditacao lectio divina enfase parafrase oracao decorar versiculo' },
      { essential: true, title: 'Prática de memorização', description: 'Decorar versículos da sua lista, de um ficheiro .md ou à escolha (prática livre)', to: '/praticar/memorizar', icon: NotebookPen, keywords: 'decorar praticar versiculo md memorizar' },
      { title: 'Decorar num dia', description: 'Sete técnicas e recordação espaçada para saber toda a lista de memorização num dia', to: '/praticar/dia', icon: NotebookPen, keywords: 'decorar memorizar tecnicas espacada lacunas letras palacio dia plano' },
      { title: 'Maratona TSK', description: 'Percorrer o Treasury of Scripture Knowledge e memorizar, passagem a passagem', to: '/praticar/maratona-tsk', icon: Zap, keywords: 'cartoes flashcards treasury' },
      { title: 'Gerar listas de versículos', description: 'Expandir capítulos e intervalos em referências, uma por linha', to: '/praticar/listas-de-versiculos', icon: List, keywords: 'lista referencias copiar capitulo intervalo' },
    ],
  },
  {
    label: 'Teologia',
    summary: 'As 28 crenças, obras de teologia adventista, quiz e respostas escritas sobre cada livro da Bíblia',
    icon: GraduationCap,
    to: '/teologia',
    items: [
      { essential: true, title: 'As 28 crenças', description: 'Cada crença da Igreja Adventista com textos-chave para estudar e decorar e as obras da biblioteca sobre o tema', to: '/teologia/crencas', icon: ScrollText, keywords: 'crencas fundamentais doutrinas adventista teologia sabado santuario trindade' },
      { title: 'Escatologia adventista', description: 'Daniel, juízo, segunda vinda, milénio, nova terra e as mensagens dos três anjos, com textos e obras da biblioteca', to: '/teologia/escatologia', icon: ScrollText, keywords: 'escatologia profecia daniel apocalipse 1844 segunda vinda milenio nova terra juizo investigativo ultimos acontecimentos tres anjos mensagens apocalipse 14 babilonia besta marca remanescente' },
      { title: 'Biblioteca teológica', description: 'Obras e revistas de teologia por tema e por crença: Ellen G. White, dissertações, pioneiros e clássicos', to: '/teologia/biblioteca', icon: Library, keywords: 'biblioteca teologica indice temas obras livros dissertacoes ellen white pioneiros classicos organizado obras de teologia revistas auss jats ministry guias estudo andrews' },
      { title: 'Quiz bíblico', description: 'Perguntas de escolha múltipla sobre cada livro do Antigo e do Novo Testamento, com o versículo que confirma a resposta', to: '/teologia/quiz', icon: GraduationCap, keywords: 'quiz teologia perguntas antigo novo testamento teste' },
      { title: 'Escrever e comparar', description: 'Escrever a resposta a uma pergunta sobre um livro e compará-la com a resposta modelo, ou pedir avaliação à IA', to: '/teologia/escrever', icon: PenLine, keywords: 'respostas escritas escrever resposta dissertativa redacao ensaio blog avaliar ia perguntas abertas' },
      { title: 'Ideias de mensagens', description: 'Guardar fontes e sínteses, acrescentar as suas notas e preparar mensagens próprias', to: '/teologia/mensagens', icon: NotebookPen, keywords: 'mensagens sermões ideias notas fontes rascunhos' },
    ],
  },
  {
    label: 'Biblioteca',
    summary: 'Livros, revistas, vídeos, áudios e redes sociais que citam a Bíblia',
    icon: Library,
    to: '/biblioteca',
    items: [
      { section: 'Ler', essential: true, title: 'Livros de estudo', description: 'Livros e guias de estudo', to: '/biblioteca?collection=', icon: Library },
      { section: 'Ler', title: 'Arquivo da Escola Sabatina', description: 'Todos os trimestres, de 1996 a 2026', to: '/biblioteca?collection=sabbath', icon: BookOpen, keywords: 'lições sabbath school trimestres' },
      {
        section: 'Ler', essential: true, title: 'Espírito de Profecia',
        description: 'Obras de Ellen G. White',
        to: '/biblioteca?collection=prophecy',
        icon: BookOpenText,
        keywords: 'ellen white egw',
      },
      { section: 'Ler', title: 'Revistas', description: 'Artigos por tema ou por número', to: '/biblioteca?collection=magazine', icon: Newspaper, keywords: 'indice artigos temas periodicos' },
      {
        section: 'Ler', title: 'Dissertações',
        description: 'Teses e trabalhos académicos',
        to: '/biblioteca?collection=dissertation',
        icon: GraduationCap,
      },
      {
        section: 'Ler', title: 'Literatura cristã',
        description: 'Obras de literatura cristã',
        to: '/biblioteca?collection=literature',
        icon: ScrollText,
      },
      { section: 'Ver e ouvir', title: 'Vídeos e áudios', description: 'Sermões, podcasts e transcrições', to: '/biblioteca?collection=youtube', icon: PlaySquare },
      { section: 'Ver e ouvir', title: 'Redes sociais', description: 'Posts e reels que citam a Bíblia', to: '/biblioteca?collection=social', icon: Share2, keywords: 'instagram facebook posts reels' },
      { section: 'Cantar', title: 'Poesia', description: 'Poemas e hinos', to: '/biblioteca?collection=poetry', icon: Feather },
      { section: 'Cantar', title: 'Letras de músicas', description: 'Por cantor ou grupo, para ler com calma', to: '/biblioteca/letras', icon: Music, keywords: 'letras musicas spotify cantar guardadas' },
      { section: 'Cantar', title: 'Hinários', description: 'Hinos com as referências bíblicas', to: '/biblioteca?collection=music', icon: Music },
    ],
  },
];

/** Collections shown as quick links on the home page. */
export const COLLECTIONS: NavItem[] = NAV_GROUPS.find((g) => g.label === 'Biblioteca')!.items.filter(
  (item) => item.to.startsWith('/biblioteca') || item.to === '/estudar/licao',
);

/** Not a study page: at the foot of the menu, beside the appearance, and in the search. */
export const BACKUP: NavItem = { title: 'Cópia de segurança', description: 'Exportar e repor os dados guardados neste navegador', to: '/copia-de-seguranca', icon: HardDriveDownload, keywords: 'backup exportar importar dados restaurar' };

export const ALL_ITEMS: NavItem[] = [HOME, BACKUP, ...NAV_GROUPS.flatMap((g) => g.items)];

/** Is `item` the page currently shown? Collections compare the query too. */
export function isActive(item: NavItem, pathname: string, search: string): boolean {
  const [path, query = ''] = item.to.split('?');
  if (path === '/') return pathname === '/';
  if (pathname !== path && !(path === '/biblioteca' && pathname === '/biblioteca/ler')) return false;
  const want = new URLSearchParams(query).get('collection');
  const have = new URLSearchParams(search).get('collection');
  if ((want ?? null) !== (have ?? null)) return false;
  return true;
}

export const BIBLE_ICON = BookOpen;
export const BOOKMARK_ICON = BookMarked;

/** The menu group the current page belongs to. */
export function groupOf(pathname: string, search: string): NavGroup | undefined {
  return NAV_GROUPS.find((g) => g.items.some((item) => isActive(item, pathname, search))) ??
    NAV_GROUPS.find((g) => g.items.some((item) => item.to.split('?')[0] === pathname)) ??
    NAV_GROUPS.find((g) => g.to === pathname);
}

/** Pages that sit under another page of the menu (their address starts with its address). */
const PARENT_OF: Record<string, string> = {
  '/estudar/comentario/mais-comentados': '/estudar/comentario',
  '/estudar/palavras-frequentes': '/estudar',
  '/estudar/marcar/ranking': '/estudar/marcar',
};

export interface Crumb {
  label: string;
  /** Absent on the page being shown. */
  to?: string;
}

/** Where the page is, from the menu: Início › area › (parent page ›) page. It mirrors the address. */
export function trailFor(pathname: string, search: string, title: string): Crumb[] {
  const item = ALL_ITEMS.find((it) => it !== HOME && isActive(it, pathname, search));
  const group = groupOf(pathname, search);
  const trail: Crumb[] = [{ label: HOME.title, to: '/' }];
  if (!item || !group) return [...trail, { label: title }];
  trail.push({ label: group.label, to: item.to === group.to ? undefined : group.to });
  const parent = ALL_ITEMS.find((it) => it.to === PARENT_OF[item.to]);
  if (parent && parent.to !== group.to) trail.push({ label: parent.title, to: parent.to });
  if (item.to !== group.to) trail.push({ label: title });
  return trail;
}

/** "Veja também": the pages that most often come next, besides the neighbours in the same menu area. */
const RELATED: Record<string, string[]> = {
  '/estudar/biblia': ['/estudar/comentario', '/estudar/referencias', '/praticar/memorizar'],
  '/estudar/comentario': ['/estudar/biblia', '/estudar/comentario/mais-comentados', '/estudar/referencias'],
  '/estudar/meu-estudo': ['/estudar/biblia', '/estudar/licao', '/teologia/mensagens'],
  '/estudar/comentario/mais-comentados': ['/estudar/comentario', '/estudar/palavras-frequentes', '/estudar/biblia'],
  '/estudar/palavras-frequentes': ['/estudar/comentario/mais-comentados', '/estudar/biblia'],
  '/estudar/referencias': ['/temas/cadeia-thompson', '/praticar/maratona-tsk', '/praticar/listas-de-versiculos'],
  '/estudar/marcar': ['/estudar/marcar/ranking', '/praticar/memorizar'],
  '/estudar/marcar/ranking': ['/estudar/marcar', '/praticar/memorizar'],
  '/temas/procurar': ['/temas/cadeia-thompson', '/biblioteca?collection='],
  '/temas/cadeia-thompson': ['/temas/procurar', '/estudar/referencias', '/praticar/memorizar'],
  '/praticar/memorizar': ['/praticar/dia', '/praticar/maratona-tsk', '/estudar/marcar'],
  '/praticar/dia': ['/praticar/memorizar', '/praticar/maratona-tsk', '/estudar/marcar'],
  '/praticar/meditar': ['/praticar/memorizar', '/estudar/biblia'],
  '/praticar/maratona-tsk': ['/praticar/memorizar', '/estudar/referencias'],
  '/teologia/crencas': ['/teologia/escatologia', '/teologia/biblioteca', '/teologia/quiz', '/praticar/memorizar'],
  '/teologia/escatologia': ['/teologia/crencas#crenca-13', '/teologia/crencas#crenca-24', '/teologia/biblioteca', '/estudar/biblia'],
  '/teologia/biblioteca': ['/teologia/crencas', '/biblioteca?collection=dissertation', '/biblioteca'],
  '/teologia/quiz': ['/teologia/crencas', '/teologia/escrever', '/estudar/biblia'],
  '/teologia/escrever': ['/teologia/quiz', '/estudar/biblia'],
  '/teologia/mensagens': ['/teologia/biblioteca', '/teologia/escrever'],
  '/praticar/listas-de-versiculos': ['/praticar/memorizar', '/estudar/referencias'],
  '/biblioteca': ['/temas/procurar', '/estudar/comentario'],
  '/biblioteca/letras': ['/biblioteca', '/praticar/memorizar'],
};

export function relatedFor(pathname: string): NavItem[] {
  return (RELATED[pathname] ?? []).map((to) => ALL_ITEMS.find((it) => it.to === to)).filter((it): it is NavItem => Boolean(it));
}
