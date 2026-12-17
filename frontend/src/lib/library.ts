// The library catalogue's data: the same sources and filters as the reader (src/js/study-library.js),
// and the same shelves (src/js/library-groups.js).
import { loadGroups } from '@/lib/legacy';
import { normalize } from '@/lib/utils';

export const COLLECTION_IDS = ['', 'sabbath', 'prophecy', 'magazine', 'dissertation', 'literature', 'youtube', 'social', 'poetry', 'music'] as const;
export type CollectionId = (typeof COLLECTION_IDS)[number];

export interface LibraryItem {
  id: string;
  title: string;
  language?: string;
  channel?: string;
  date?: string;
  duration?: number;
  platform?: string;
  mediaType?: string;
}

const SOCIAL = ['instagram', 'whatsapp', 'facebook'];

const ENDPOINTS: Partial<Record<CollectionId, string>> = {
  '': 'resource-books',
  sabbath: 'sabbath-lessons',
  magazine: 'magazines',
  dissertation: 'dissertations',
  literature: 'literature',
  youtube: 'youtube',
  social: 'youtube',
  poetry: 'poetry',
  music: 'poetry',
};

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Não foi possível ler o catálogo (HTTP ${response.status}). Confirme que o servidor local está a correr.`);
  return response.json();
}

function books(payload: unknown): LibraryItem[] {
  const list = Array.isArray(payload) ? payload : (payload as { books?: unknown })?.books;
  if (!Array.isArray(list)) throw new Error('Catálogo inválido.');
  return list.filter((item): item is LibraryItem => typeof item?.id === 'string' && typeof item?.title === 'string');
}

async function local(collection: CollectionId): Promise<LibraryItem[]> {
  const endpoint = ENDPOINTS[collection];
  if (!endpoint) return [];
  if (collection === 'sabbath') {
    // the plain file server has no /sabbath-lessons
    const response = await fetch('/sabbath-lessons', { cache: 'no-store' });
    if (response.status === 404) return books(await fetchJson('/data/study-books/sabbath.json'));
    if (!response.ok) throw new Error(`Não foi possível ler o catálogo (HTTP ${response.status}).`);
    return books(await response.json());
  }
  return books(await fetchJson(`/${endpoint}`));
}

export async function loadCatalogue(collection: CollectionId): Promise<LibraryItem[]> {
  await loadGroups(['studyBooks', 'libraryGroups']);
  if (collection === 'prophecy') return (window.STUDY_BOOKS ?? []).filter((b) => b.collection === 'prophecy');
  let items = await local(collection);
  if (collection === 'youtube' || collection === 'social') {
    return items.filter((item) => SOCIAL.includes(item.platform ?? '') === (collection === 'social'));
  }
  if (collection === 'poetry' || collection === 'music') {
    if (collection === 'music') items = items.concat(books(await fetchJson('/data/study-books/music.json')));
    const songs = window.LibraryGroups!.songBooks;
    return items.filter((item) => (/^music-/.test(item.id) || songs.includes(item.id)) === (collection === 'music'));
  }
  if (collection === '') return (window.STUDY_BOOKS ?? []).filter((b) => b.collection !== 'prophecy').concat(items) as LibraryItem[];
  return items;
}

/** Which collection the reader must open for a saved book. */
export function collectionOf(id: string): CollectionId {
  if (/^media-(instagram|facebook|whatsapp)-/.test(id)) return 'social';
  if (/^(youtube|media)-/.test(id)) return 'youtube';
  for (const prefix of ['sabbath', 'magazine', 'dissertation', 'literature', 'music'] as const) {
    if (id.startsWith(`${prefix}-`)) return prefix;
  }
  if (id.startsWith('poetry-')) return window.LibraryGroups?.songBooks.includes(id) ? 'music' : 'poetry';
  return window.STUDY_BOOKS?.find((b) => b.id === id)?.collection === 'prophecy' ? 'prophecy' : '';
}

/** Address of the reader with a book open (or, without one, ready to search the collection). */
export function readerUrl(collection: CollectionId, id?: string): string {
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (id) params.set('studyBook', id);
  else params.set('ler', '1');
  return `/biblioteca/ler?${params}`;
}

/** The options of the library that open in the reader (study-library.js, ?ferramenta=). */
export type LibraryTool = 'versiculo' | 'texto' | 'exportar' | 'diario' | 'tesouros' | 'meditacao' | 'temas' | 'letras';

export function toolUrl(collection: CollectionId, tool: LibraryTool, channel = ''): string {
  const params = new URLSearchParams();
  if (collection) params.set('collection', collection);
  if (channel) params.set('channel', channel);
  params.set('ferramenta', tool);
  return `/biblioteca/ler?${params}`;
}

/** How many treasures and promises the reader has saved. */
export function treasureCount(): number {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('studyTreasures.v1') || '[]');
    return Array.isArray(saved) ? saved.length : 0;
  } catch {
    return 0;
  }
}

export interface Progress {
  id: string;
  title: string;
  section: number;
  total: number;
  sectionTitle: string;
  updatedAt: number;
}

/** The last books read, newest first (saved by the reader). */
export function recentReading(limit = 3): Progress[] {
  try {
    const saved = JSON.parse(localStorage.getItem('studyReadingProgress.v1') || '{}') as Record<string, Record<string, unknown>>;
    return Object.entries(saved)
      .filter(([id, entry]) => id !== '_lastBookId' && entry && typeof entry === 'object')
      .map(([id, entry]) => ({
        id,
        title: String(entry.bookTitle || id),
        section: Number(entry.section) || 0,
        total: Number(entry.totalSections) || 0,
        sectionTitle: String(entry.sectionTitle || ''),
        updatedAt: Number(entry.updatedAt) || 0,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
  } catch {
    return [];
  }
}

export interface TitleHit {
  id: string;
  title: string;
  detail: string;
  to: string;
}

const SEARCHED: CollectionId[] = ['', 'prophecy', 'literature', 'dissertation', 'sabbath', 'youtube', 'social'];
let titles: Promise<(TitleHit & { words: string })[]> | null = null;

/** Every title of the library, read once, the first time the search asks for it. */
function allTitles() {
  titles ??= Promise.all(SEARCHED.map((c) => loadCatalogue(c).then((items) => ({ c, items }), () => ({ c, items: [] as LibraryItem[] })))).then((lists) =>
    lists.flatMap(({ c, items }) =>
      items.map((i) => ({ id: i.id, title: i.title, detail: i.channel ?? '', to: readerUrl(c, i.id), words: normalize(`${i.title} ${i.channel ?? ''}`) })),
    ),
  );
  return titles;
}

export async function searchTitles(query: string, limit = 8): Promise<TitleHit[]> {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return (await allTitles()).filter((t) => words.every((w) => t.words.includes(w))).slice(0, limit);
}
