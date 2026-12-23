import { formatPassage, verseText, versesOf, type Passage, type VerseId } from '@/lib/passage';
import type { BibleBook } from '@/lib/legacy';

/** The collections of the study library that have a tab of their own in the study (serve.py /library-verses). */
export interface CollectionSpec {
  id: string;
  collection: string;
  label: string;
  /** What is searched, for the status line. */
  what: string;
  one: string;
  many: string;
  /** «Praticar de memória os textos deste livro». */
  self: string;
}

export const COLLECTIONS: CollectionSpec[] = [
  { id: 'egw', collection: 'prophecy', label: 'Ellen G. White', what: 'livros do Espírito de Profecia (Ellen G. White)', one: 'livro', many: 'livros', self: 'deste livro' },
  { id: 'study', collection: 'study', label: 'Livros de estudo', what: 'livros de estudo', one: 'livro', many: 'livros', self: 'deste livro' },
  { id: 'mag', collection: 'magazine', label: 'Revistas', what: 'revistas e artigos importados', one: 'número', many: 'números', self: 'deste número' },
  { id: 'diss', collection: 'dissertation', label: 'Dissertações', what: 'dissertações', one: 'dissertação', many: 'dissertações', self: 'desta dissertação' },
  { id: 'lit', collection: 'literature', label: 'Literatura cristã', what: 'livros de literatura cristã', one: 'livro', many: 'livros', self: 'deste livro' },
  { id: 'poetry', collection: 'poetry', label: 'Poesia e hinos', what: 'livros de poesia', one: 'livro', many: 'livros', self: 'deste livro' },
  { id: 'music', collection: 'music', label: 'Letras de músicas', what: 'letras de hinários e músicas', one: 'hinário', many: 'hinários', self: 'deste hinário' },
];

export interface LibraryHit {
  line: number;
  section?: string;
  text: string;
  allRefs?: string[];
}
export interface LibraryBook {
  id: string;
  title: string;
  group?: string;
  language?: string;
  lineCount: number;
  hits: LibraryHit[];
}
export interface LibraryVerses {
  imported: number;
  total: number;
  books: LibraryBook[];
}

/** «book.chapter.verse» keys of every verse of the passage, no repeats. */
export function verseKeys(verses: VerseId[]): string[] {
  return [...new Set(verses.map((v) => `${v.bookIdx}.${v.chapter}.${v.verse}`))];
}

/** The books of a collection that cite these verses, with the paragraphs that do. */
export async function fetchLibraryVerses(collection: string, keys: string[]): Promise<LibraryVerses> {
  const r = await fetch(`/library-verses?collection=${collection}&refs=${keys.slice(0, 3000).join(',')}&limit=40&hits=8`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json() as Promise<LibraryVerses>;
}

/** How many books of each collection cite these verses, by spec id; a collection that cannot say is left out. */
export async function fetchCounts(keys: string[]): Promise<Record<string, number>> {
  const found = await Promise.all(
    COLLECTIONS.map((spec) =>
      fetchLibraryVerses(spec.collection, keys).then(
        (d) => (d.imported ? ([spec.id, d.total || d.books.length] as const) : null),
        () => null,
      ),
    ),
  );
  return Object.fromEntries(found.filter((x) => x !== null));
}

const wordList = (text: string) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{3,}/g) ?? [];

/** The passage in the Bibles a paragraph may quote: Portuguese and, once loaded, King James (for English books). */
export function quotedText(books: BibleBook[], p: Passage): string {
  return versesOf(books, p)
    .flatMap((v) => [verseText(books, v.bookIdx, v.chapter, v.verse), verseText(window.BIBLE_KJV, v.bookIdx, v.chapter, v.verse)])
    .join(' ');
}

/**
 * How much a paragraph says beyond quoting the passage: its words that are not in the verses (`quoted`).
 * «misericórdias. Salmos 51:1.» says nothing; a paragraph that explains the verse says a lot.
 */
export function substance(text: string, quoted: string): number {
  const verse = new Set(wordList(quoted));
  return wordList(text).filter((word) => !verse.has(word)).length;
}

/** substance of one paragraph, not counting any verse it cites (a long quotation of the whole psalm says nothing). */
export function hitSubstance(books: BibleBook[], p: Passage, hit: LibraryHit): number {
  return substance(hit.text, [p, ...refRanges(hit.allRefs ?? [])].map((r) => quotedText(books, r)).join(' '));
}

/** The books that say most about the passage first, and in each its fullest paragraphs first. */
export function bySubstance(books: LibraryBook[], measure: (hit: LibraryHit) => number): LibraryBook[] {
  return books
    .map((b) => {
      const hits = b.hits.map((hit) => ({ hit, n: measure(hit) })).sort((x, y) => y.n - x.n);
      return { book: { ...b, hits: hits.map((x) => x.hit) }, best: hits[0]?.n ?? 0 };
    })
    .sort((a, b) => b.best - a.best)
    .map((x) => x.book);
}

/** «b.c.v» keys to passages, consecutive verses of a chapter joined (João 9:1-41, not 41 chips). */
export function refRanges(refs: string[]): Passage[] {
  const list = refs
    .map((r) => r.split('.').map(Number))
    .filter((n) => n.length >= 3 && !n.some(Number.isNaN))
    .sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const out: Passage[] = [];
  for (const n of list) {
    const last = out[out.length - 1];
    if (last && last.bookIdx === n[0] && last.chapter === n[1] && n[2] <= last.verseEnd + 1) last.verseEnd = Math.max(last.verseEnd, n[2]);
    else out.push({ bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[1], verseEnd: n[2] });
  }
  return out;
}

/** The reader of the library, open at one paragraph of a book. */
export function bookHref(collection: string, id: string, line: number): string {
  return `/biblioteca/ler?${collection === 'study' ? '' : `collection=${collection}&`}studyBook=${encodeURIComponent(id)}&sourceLine=${line}`;
}

/** The reader searching a whole collection for the verse. */
export function searchHref(collection: string, p: Passage): string {
  return `/biblioteca/ler?${collection === 'study' ? '' : `collection=${collection}&`}scope=all&bibleBook=${p.bookIdx}&chapter=${p.chapter}&verse=${p.verseStart}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export { formatPassage };
