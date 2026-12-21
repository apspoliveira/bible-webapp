import { describe, expect, it } from 'vitest';
import { blocksOf, chunks, grade, hiddenWords, initials, passageText, referenceOptions, words } from './memorize';

const JN = 'Porque Deus amou o mundo de tal maneira, que deu o seu Filho unigénito.';

describe('memorize', () => {
  it('initials keeps punctuation', () => {
    expect(initials('Porque Deus amou, “o” mundo.')).toBe('P D a, “o” m.');
  });

  it('hiddenWords is stable and nested', () => {
    const a = hiddenWords(JN, 30);
    const b = hiddenWords(JN, 60);
    expect(hiddenWords(JN, 30)).toEqual(a);
    for (const i of a) expect(b.has(i)).toBe(true);
    expect(hiddenWords(JN, 100).size).toBe(words(JN).length);
    expect(hiddenWords(JN, 0).size).toBe(0);
  });

  it('chunks rebuild the verse', () => {
    expect(chunks(JN).join(' ')).toBe(JN);
  });

  it('grade ignores accents, case and punctuation, and counts order', () => {
    expect(grade(JN, 'porque deus amou o mundo de tal maneira que deu o seu filho unigenito').percent).toBe(100);
    const g = grade('a b c d', 'a c d');
    expect(g.marks).toEqual(['ok', 'miss', 'ok', 'ok']);
    expect(grade('a b', '').percent).toBe(0);
  });

  it('passageText joins the verses', () => {
    const books = [{ name: 'X', chapters: [['um', 'dois', 'três']] }];
    expect(passageText(books, { bookIdx: 0, chapter: 1, verseStart: 2, verseEnd: 3 })).toBe('dois três');
  });

  it('blocksOf and referenceOptions', () => {
    expect(blocksOf([1, 2, 3, 4, 5, 6, 7], 5)).toEqual([[1, 2, 3, 4, 5], [6, 7]]);
    const items = ['a', 'b', 'c', 'd', 'e'].map((k) => ({ key: k, bookIdx: 0, chapter: 1, verseStart: 1, verseEnd: 1, reference: k }));
    const o = referenceOptions(items, 'c', 7);
    expect(o).toHaveLength(4);
    expect(o.some((i) => i.key === 'c')).toBe(true);
  });
});
