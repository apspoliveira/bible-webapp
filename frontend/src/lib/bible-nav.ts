import type { BibleBook } from '@/lib/legacy';
import { formatPassage, type Passage } from '@/lib/passage';

/** A chosen set of verses of one chapter. */
export interface Selection {
  from: number;
  to: number;
}

const plain = (text: string) => text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[.\s]+/g, '');

/** The book a typed name means: «Jó» is Job, «Jo» John, abbreviations and beginnings of names work; -1 when none. */
export function findBook(books: BibleBook[], text: string): number {
  const wanted = plain(text);
  if (!wanted) return -1;
  const typed = text.trim().toLowerCase(); // with its accents: «jó» is Job, «jo» John
  const same = books.findIndex((b) => b.name.toLowerCase() === typed);
  if (same !== -1) return same;
  if (wanted === 'jo') return books.findIndex((b) => b.name === 'João');
  const names = books.map((b) => plain(b.name));
  const exact = names.indexOf(wanted);
  if (exact !== -1) return exact;
  const abbrev = books.findIndex((b) => plain(b.abbrev) === wanted);
  if (abbrev !== -1) return abbrev;
  return names.findIndex((n) => n.startsWith(wanted) || (wanted.startsWith(n) && wanted.length - n.length < 3));
}

export interface Reference {
  book: number;
  chapter: number;
  from: number;
  to: number;
}

/** «João 3:16-18», «Salmo 23», «Judas» → where it is, or null. `from` is 0 for a whole chapter. */
export function parseReference(books: BibleBook[], text: string): Reference | null {
  const m = /^(\d?\s*[^\d]+?)\s*(?:(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?)?$/.exec(text.trim());
  if (!m) return null;
  const book = findBook(books, m[1]);
  const chapter = Number(m[2] || 1);
  const from = Number(m[3] || 0);
  const to = Number(m[4] || from);
  const count = book === -1 ? 0 : (books[book].chapters[chapter - 1] ?? []).length;
  if (!count || from > count || (m[3] && !from) || to < from) return null;
  return { book, chapter, from, to: Math.min(to, count) };
}

/** The chapter before or after; null at the ends of the Bible. */
export function turnChapter(books: BibleBook[], book: number, chapter: number, step: 1 | -1): { book: number; chapter: number } | null {
  let b = book;
  let c = chapter + step;
  if (c < 1) {
    b--;
    if (b < 0) return null;
    c = books[b].chapters.length;
  }
  if (c > books[b].chapters.length) {
    b++;
    if (b >= books.length) return null;
    c = 1;
  }
  return { book: b, chapter: c };
}

export function selectionPassage(book: number, chapter: number, s: Selection): Passage {
  return { bookIdx: book, chapter, verseStart: s.from, chapterEnd: chapter, verseEnd: s.to };
}

/** The verses ready to paste: one quoted verse, or numbered lines, ending with the reference. */
export function selectionText(books: BibleBook[], book: number, chapter: number, s: Selection): string {
  const verses = books[book].chapters[chapter - 1] ?? [];
  const lines: string[] = [];
  for (let v = s.from; v <= s.to; v++) lines.push((s.to > s.from ? `${v} ` : '') + (verses[v - 1] ?? ''));
  const ref = formatPassage(selectionPassage(book, chapter, s), books);
  return s.to > s.from ? `${lines.join('\n')}\n— ${ref}` : `“${lines[0]}” — ${ref}`;
}

/** The address of a chapter or of chosen verses (relative to the page: the caller adds the origin). */
export function bibleQuery(book: number, chapter: number, s: Selection | null): string {
  return `?book=${book}&chapter=${chapter}${s ? `&verse=${s.from}${s.to > s.from ? `&toVerse=${s.to}` : ''}` : ''}`;
}

/** What the address says: a chapter, maybe with verses chosen (out-of-range verses are ignored). */
export function fromQuery(books: BibleBook[], params: URLSearchParams, last: { book?: number; chapter?: number }): { book: number; chapter: number; selected: Selection | null } {
  let book = Number(params.has('book') ? params.get('book') : (last.book ?? 0));
  let chapter = Number((params.has('book') ? params.get('chapter') : last.chapter) || 1);
  if (!books[book]?.chapters[chapter - 1]?.length) {
    book = 0;
    chapter = 1;
  }
  const count = books[book].chapters[chapter - 1].length;
  const from = Number(params.get('verse') || 0);
  const to = Number(params.get('toVerse') || from);
  return { book, chapter, selected: from >= 1 && from <= count ? { from, to: Math.min(Math.max(to, from), count) } : null };
}
