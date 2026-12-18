import { looksEnglish, translatePieces } from './translate';

describe('looksEnglish', () => {
  it('tells English from Portuguese', () => {
    expect(looksEnglish('the beginning of the word, and it was with God')).toBe(true);
    expect(looksEnglish('o princípio da palavra, e era com Deus')).toBe(false);
    expect(looksEnglish('123')).toBe(false);
  });
});

describe('translatePieces', () => {
  it('keeps line breaks and skips pieces without words', async () => {
    const seen: string[] = [];
    const out = await translatePieces('  hello world \n\n 12 \nsecond line', async (t) => {
      seen.push(t);
      return t.toUpperCase();
    });
    expect(out).toBe('  HELLO WORLD \n\n 12 \nSECOND LINE');
    expect(seen).toEqual(['hello world', 'second line']);
  });
});
