import { CatalogueEntry } from './study-book';
import { rootUrl } from './shared-data';

export type Collection = 'prophecy' | 'sabbath' | 'study' | 'magazine' | 'dissertation' | 'youtube' | 'poetry' | 'music';
export const collectionNames: Record<Collection, string> = {
  prophecy: 'Espírito de Profecia', sabbath: 'Escola Sabatina', study: 'Livros de estudo', magazine: 'Revistas',
  dissertation: 'Dissertações', youtube: 'YouTube', poetry: 'Poesia', music: 'Letras de músicas',
};

const songBooks = new Set([
  'poetry-practicapoetica-sda-church-hymnal',
  'poetry-practicapoetica-songs-of-hope-and-trust',
  'poetry-practicapoetica-song-in-the-night',
  'poetry-practicapoetica-joyful-sound-with-nature',
  'poetry-practicapoetica-awake-and-sing',
]);

export function legacyCollectionForId(id: string): string | undefined {
  if (songBooks.has(id)) return 'music';
  return /^(sabbath|magazine|dissertation|youtube|poetry|music)-/.exec(id)?.[1];
}

export function parseCollection(value: string | null): Collection {
  return value && Object.prototype.hasOwnProperty.call(collectionNames, value) ? value as Collection : 'prophecy';
}

function validateEntries(value: unknown, pattern: RegExp, youtube = false): CatalogueEntry[] {
  if (!Array.isArray(value) || value.some((entry) => !entry || typeof entry !== 'object' ||
      typeof entry.id !== 'string' || !pattern.test(entry.id) || typeof entry.title !== 'string' ||
      !['eng', 'por', 'spa'].includes(entry.language) ||
      (youtube && (typeof entry.channel !== 'string' || !entry.channel.trim())))) {
    throw new Error('Catálogo local inválido.');
  }
  return value;
}

export async function loadCatalogue(collection: Collection, initial: CatalogueEntry[]): Promise<CatalogueEntry[]> {
  if (collection === 'prophecy') return initial.filter((entry) => entry.collection === 'prophecy');
  const endpoint = collection === 'study' ? 'resource-books' :
    collection === 'sabbath' ? 'sabbath-lessons' :
    collection === 'magazine' ? 'magazines' : collection === 'dissertation' ? 'dissertations' :
    collection === 'youtube' ? 'youtube' : 'poetry';
  const response = await fetch(new URL(endpoint, rootUrl), { cache: 'no-store' });
  let rawEntries: unknown;
  const contentType = response.headers.get('content-type') || '';
  if (response.status === 404 || (response.ok && contentType.includes('text/html'))) {
    const fallback = await fetch(new URL(endpoint + '.json', rootUrl), { cache: 'no-store' });
    if (!fallback.ok) throw new Error('Catálogo ' + endpoint + ': HTTP ' + fallback.status);
    rawEntries = await fallback.json();
  } else {
    if (!response.ok) throw new Error('Catálogo ' + endpoint + ': HTTP ' + response.status);
    rawEntries = await response.json();
  }
  const pattern = collection === 'study' ? /^resource-book-202[1-7]$/ :
    collection === 'sabbath' ? /^sabbath-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
    collection === 'magazine' ? /^magazine-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
    collection === 'dissertation' ? /^dissertation-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
    collection === 'youtube' ? /^youtube-[a-z0-9]+(?:-[a-z0-9]+)*$/ :
    /^(?:poetry|music)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
  let entries = validateEntries(rawEntries, pattern, collection === 'youtube');
  if (collection === 'music') {
    const musicResponse = await fetch(new URL('data/study-books/music.json', rootUrl), { cache: 'no-store' });
    if (!musicResponse.ok) throw new Error('Catálogo de músicas: HTTP ' + musicResponse.status);
    const data: unknown = await musicResponse.json();
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 || !('books' in data)) {
      throw new Error('Catálogo de músicas inválido.');
    }
    entries = entries.concat(validateEntries(data.books, pattern));
  }
  if (collection === 'music' || collection === 'poetry') {
    entries = entries.filter((entry) => {
      const song = entry.id.startsWith('music-') || songBooks.has(entry.id);
      return collection === 'music' ? song : !song;
    });
  }
  if (collection === 'study') entries = initial.filter((entry) => entry.collection !== 'prophecy').concat(entries);
  const ids = new Set<string>();
  for (const entry of entries) {
    if (ids.has(entry.id)) throw new Error('Entrada duplicada no catálogo: ' + entry.id);
    ids.add(entry.id);
  }
  return entries;
}
