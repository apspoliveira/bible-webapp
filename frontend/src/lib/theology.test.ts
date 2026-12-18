import { describe, expect, it } from 'vitest';
import { beliefsForPassage, localQuizForPassage, worksForBeliefs } from './theology';

const verse = (bookIdx: number, chapter: number, v: number) => ({ bookIdx, chapter, verseStart: v, chapterEnd: chapter, verseEnd: v });

describe('theology links to a passage', () => {
  it('finds the beliefs that cite a verse (Hebrews 8:1 is the heavenly sanctuary)', () => {
    const numbers = beliefsForPassage(verse(57, 8, 1)).map((b) => b.n);
    expect(numbers).toContain(24);
  });
  it('matches a whole-chapter reference (Revelation 20 is the millennium)', () => {
    expect(beliefsForPassage(verse(65, 20, 4)).map((b) => b.n)).toContain(27);
  });
  it('finds nothing for a verse no belief cites', () => {
    expect(beliefsForPassage(verse(14, 2, 1))).toEqual([]);
  });
  it('lists the library works of the matching beliefs once each', () => {
    const works = worksForBeliefs(beliefsForPassage(verse(57, 8, 1)));
    expect(new Set(works.map((w) => w.id)).size).toBe(works.length);
    expect(works.some((w) => w.id === 'lib-en-jtl4')).toBe(true);
  });
  it('finds quiz questions of a verse in the Portuguese banks', () => {
    const list = localQuizForPassage(verse(42, 3, 16), 'João');
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((q) => q.book === 'João' && q.chapter === 3 && q.verse === 16)).toBe(true);
  });
});
