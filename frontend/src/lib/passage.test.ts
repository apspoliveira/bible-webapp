import type { BibleBook } from '@/lib/legacy';
import { formatPassage, parsePericopes, passageFromKey, passageFromRef, pericopeRange, pericopesFor, versesOf, verseText } from './passage';

const books = [{ name: 'Génesis', chapters: [['a', 'b', 'c'], ['d', 'e']] }, { name: 'Êxodo', chapters: [['x']] }] as unknown as BibleBook[];

describe('passage keys', () => {
  it('reads full keys and refs', () => {
    expect(passageFromKey('0.1.2.1.3')).toEqual({ bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 1, verseEnd: 3 });
    expect(passageFromKey('0.1.2')).toBeNull();
    expect(passageFromRef('0.1.2')).toEqual({ bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 1, verseEnd: 2 });
    expect(passageFromRef('0.1.2.3')?.verseEnd).toBe(3);
    expect(passageFromRef('a.b.c')).toBeNull();
  });
  it('formats one verse, a range and a range across chapters', () => {
    expect(formatPassage({ bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 1, verseEnd: 2 }, books)).toBe('Génesis 1:2');
    expect(formatPassage({ bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 1, verseEnd: 3 }, books)).toBe('Génesis 1:2-3');
    expect(formatPassage({ bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 2, verseEnd: 1 }, books)).toBe('Génesis 1:2–2:1');
  });
});

describe('verses', () => {
  it('lists the verses across chapters and clips to the chapter length', () => {
    expect(versesOf(books, { bookIdx: 0, chapter: 1, verseStart: 2, chapterEnd: 2, verseEnd: 9 }).map((v) => `${v.chapter}:${v.verse}`)).toEqual(['1:2', '1:3', '2:1', '2:2']);
  });
  it('gives empty text for a missing verse', () => {
    expect(verseText(books, 0, 1, 2)).toBe('b');
    expect(verseText(books, 0, 9, 1)).toBe('');
    expect(verseText(undefined, 0, 1, 1)).toBe('');
  });
});

describe('pericopes', () => {
  const list = parsePericopes('start\tend\ttitle\n01001001\t01001005\tA criação\nbad\tline\tx\n01002001\t01002003\tO jardim\n');
  it('parses and skips bad lines', () => expect(list).toHaveLength(2));
  it('finds those that overlap a passage', () => {
    const found = pericopesFor(list, { bookIdx: 0, chapter: 1, verseStart: 3, chapterEnd: 1, verseEnd: 3 });
    expect(found.map((x) => x.title)).toEqual(['A criação']);
    expect(pericopeRange(found[0])).toEqual({ bookIdx: 0, chapter: 1, verseStart: 1, chapterEnd: 1, verseEnd: 5 });
  });
});
