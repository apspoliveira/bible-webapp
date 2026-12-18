import type { BibleBook } from '@/lib/legacy';
import { bibleQuery, findBook, fromQuery, parseReference, selectionText, turnChapter } from './bible-nav';

const mk = (name: string, abbrev: string, chapters: number[]) => ({ name, abbrev, chapters: chapters.map((n) => Array.from({ length: n }, (_, i) => `v${i + 1}`)) });
const books = [mk('Jó', 'Jó', [3, 3, 3]), mk('João', 'Jo', [5, 4]), mk('1 João', '1Jo', [2]), mk('Salmos', 'Sl', [10, 10, 10])] as unknown as BibleBook[];

describe('findBook', () => {
  it('tells Jó from João and takes abbreviations and beginnings', () => {
    expect(findBook(books, 'jó')).toBe(0);
    expect(findBook(books, 'jo')).toBe(1);
    expect(findBook(books, 'JOAO')).toBe(1);
    expect(findBook(books, '1 jo')).toBe(2);
    expect(findBook(books, 'sal')).toBe(3);
    expect(findBook(books, 'xyz')).toBe(-1);
  });
});

describe('parseReference', () => {
  it('reads chapters, verses and ranges', () => {
    expect(parseReference(books, 'João 2:3-4')).toEqual({ book: 1, chapter: 2, from: 3, to: 4 });
    expect(parseReference(books, 'Salmos 3')).toEqual({ book: 3, chapter: 3, from: 0, to: 0 });
    expect(parseReference(books, 'Salmos')).toEqual({ book: 3, chapter: 1, from: 0, to: 0 });
    expect(parseReference(books, 'João 1:2-99')?.to).toBe(5);
  });
  it('refuses what does not exist', () => {
    expect(parseReference(books, 'João 9')).toBeNull();
    expect(parseReference(books, 'João 1:9')).toBeNull();
    expect(parseReference(books, 'João 1:4-2')).toBeNull();
    expect(parseReference(books, 'Nada 1')).toBeNull();
  });
});

describe('turnChapter', () => {
  it('goes across books and stops at the ends', () => {
    expect(turnChapter(books, 1, 2, 1)).toEqual({ book: 2, chapter: 1 });
    expect(turnChapter(books, 1, 1, -1)).toEqual({ book: 0, chapter: 3 });
    expect(turnChapter(books, 0, 1, -1)).toBeNull();
    expect(turnChapter(books, 3, 3, 1)).toBeNull();
  });
});

describe('selection and address', () => {
  it('quotes one verse or numbers several', () => {
    expect(selectionText(books, 1, 1, { from: 2, to: 2 })).toBe('“v2” — João 1:2');
    expect(selectionText(books, 1, 1, { from: 2, to: 3 })).toBe('2 v2\n3 v3\n— João 1:2-3');
  });
  it('writes and reads the address', () => {
    expect(bibleQuery(1, 1, { from: 2, to: 3 })).toBe('?book=1&chapter=1&verse=2&toVerse=3');
    expect(bibleQuery(1, 1, null)).toBe('?book=1&chapter=1');
    expect(fromQuery(books, new URLSearchParams('book=1&chapter=1&verse=2&toVerse=9'), {})).toEqual({ book: 1, chapter: 1, selected: { from: 2, to: 5 } });
    expect(fromQuery(books, new URLSearchParams(''), { book: 3, chapter: 2 })).toEqual({ book: 3, chapter: 2, selected: null });
    expect(fromQuery(books, new URLSearchParams('book=9&chapter=9'), {})).toEqual({ book: 0, chapter: 1, selected: null });
  });
});
