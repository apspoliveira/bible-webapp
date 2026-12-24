import { describe, expect, it } from 'vitest';
import { likeByNounsAndVerbs, likeVerses, rankSimilar, similarByStrong, similarVerses, type Lexical, likeByIdea } from './similar';

// one book, one chapter, four verses
const table = [[[['G1', 'G2', 'G9'], ['G1', 'G2', 'G3'], ['G9', 'G7'], ['G1', 'G9', 'G9', 'G5', 'G6', 'G8']]]];
describe('similarByStrong', () => {
  it('ranks by shared Strong words, skips the verse itself and one-word matches', () => {
    const out = similarByStrong(table, 0, 1, 1, () => false);
    expect(out.map((s) => s.ref)[0]).toEqual([0, 1, 2]);
    expect(out.some((s) => s.ref[2] === 3)).toBe(false);
    expect(out[0].strong.sort()).toEqual(['G1', 'G2']);
  });
  it('ignores stop codes', () => {
    expect(similarByStrong(table, 0, 1, 1, (c) => c === 'G1')).toEqual([]);
  });
});

describe('similarByStrong by book', () => {
  it('keeps only the chosen book', () => {
    const two = [table[0], [[['G1', 'G2']]]];
    expect(similarByStrong(two, 0, 1, 1, () => false, 40, 1).map((s) => s.ref[0])).toEqual([1]);
    expect(similarByStrong(two, 0, 1, 1, () => false, 40, 0).every((s) => s.ref[0] === 0)).toBe(true);
  });
});

describe('similarByStrong by testament', () => {
  it('splits the Bible after Malachi', () => {
    const whole = Array.from({ length: 40 }, (_, b) => (b === 0 || b === 38 || b === 39 ? [[['G1', 'G2'], ['G1', 'G2']]] : []));
    const found = (only: 'ot' | 'nt') => similarByStrong(whole, 0, 1, 1, () => false, 40, only).map((s) => s.ref[0]);
    expect([...new Set(found('ot'))].sort((a, b) => a - b)).toEqual([0, 38]);
    expect([...new Set(found('nt'))]).toEqual([39]);
  });
});

describe('similarVerses', () => {
  const lex: Lexical = {
    buildSourceWordSet: (texts) => Object.fromEntries(texts.join(' ').split(' ').map((w) => [w, true as const])),
    findSynonymMatches: () => ({ count: 0, pairs: [] }),
    isStrongStopWord: () => false,
  };
  it('puts the verse with the same rare words in the translation first, plural or singular', () => {
    const books = [{ name: 'A', chapters: [['misericordias transgressao deus', 'deus trigo', 'deus misericordia transgressoes', 'x', 'y', 'z']] }];
    const same = [[[['G1', 'G2'], ['G1', 'G2'], ['G1', 'G2']]]];
    expect(similarVerses(books, same, lex, 0, 1, 1).map((s) => s.ref[2])).toEqual([3, 2]);
    // only verses an Adventist source cites close by; words weigh half, sources and works a quarter each
    expect(similarVerses(books, same, lex, 0, 1, 1, 5, undefined, { '0.1.4': [1, 1], '0.1.3': [0, 90] }).map((s) => s.ref[2])).toEqual([4]);
    expect(similarVerses(books, same, lex, 0, 1, 1, 5, undefined, { '0.1.2': [50, 900], '0.1.3': [1, 1] }).map((s) => [s.ref[2], s.sources, s.works])).toEqual([[2, 50, 900], [3, 1, 1]]);
  });
  it('orders by one thing alone, without asking for an Adventist source', () => {
    const books = [{ name: 'A', chapters: [['misericordia deus', 'trigo', 'deus misericordia', 'x', 'y']] }];
    const same = [[[['G1', 'G2'], [], ['G1', 'G2']]]];
    const found = likeVerses(books, same, lex, 0, 1, 1, undefined, { '0.1.2': [3, 1], '0.1.4': [1, 8], '0.1.5': [0, 9] });
    const verses = (by: Parameters<typeof rankSimilar>[1]) => rankSimilar(found, by, 5).map((s) => s.ref[2]);
    expect(verses('words')).toEqual([3]);
    expect(verses('sources')).toEqual([2, 4]);
    expect(verses('works')).toEqual([5, 4, 2]);
    expect(verses('all').sort()).toEqual([2, 4]);
  });
  it('does not count words that only say when: «sempre» alone is not a likeness', () => {
    const books = [{ name: 'A', chapters: [['meu pecado sempre', 'louvor para sempre', 'pecado']] }];
    const none = [[[[], [], []]]];
    const found = likeVerses(books, none, lex, 0, 1, 1, undefined, { '0.1.2': [0, 1], '0.1.3': [0, 1] });
    expect(rankSimilar(found, 'words', 5).map((s) => s.ref[2])).toEqual([3]);
  });
  it('does not count words that only measure', () => {
    const books = [{ name: 'A', chapters: [['multidão misericordias', 'multidão estrelas', 'misericordias']] }];
    const codes = [[[['H7230', 'H430', 'H1'], ['H7230', 'H430'], ['H430', 'H1']]]];
    expect(similarVerses(books, codes, lex, 0, 1, 1).map((s) => s.ref[2])).toEqual([3]);
  });
});

describe('likeByNounsAndVerbs', () => {
  const none = () => false;
  it('counts only the nouns and verbs', () => {
    const codes = [[[['H1', 'H2', 'H3'], ['H1', 'H2'], ['H3', 'H9'], ['H1', 'H9']]]];
    expect(likeByNounsAndVerbs(codes, new Set(['H1', 'H2']), none, 0, 1, 1).map((s) => s.ref[2])).toEqual([2]);
    // one noun in the verse: that one is enough
    expect(likeByNounsAndVerbs(codes, new Set(['H3']), none, 0, 1, 1).map((s) => s.ref[2])).toEqual([3]);
  });
});

describe('likeByIdea', () => {
  const index = {
    topics: [['Confession', ''], ['Sheep', '']] as [string, string][],
    verses: { '0.1.1': [0], '0.1.2': [0], '0.1.3': [0], '0.1.4': [0], '0.1.5': [0], '0.2.1': [0], '1.1.1': [1] },
  };
  const near = { '0.1.2': [3, 3], '0.1.3': [2, 2], '0.1.4': [1, 1], '0.1.5': [1, 1], '1.1.1': [9, 9] } as Record<string, [number, number]>;

  it('needs two criteria and limits the same chapter', () => {
    const found = likeByIdea([index], [['0.2.1', '2.1.1']], near, 0, 1, 1);
    expect(found.map((s) => s.ref.join('.')).sort()).toEqual(['0.1.2', '0.1.3', '0.1.4', '0.2.1']);
    expect(found.find((s) => s.ref.join('.') === '0.2.1')).toMatchObject({ themes: ['Confession'], meaning: 1 });
  });

  it('keeps to the scope', () => {
    expect(likeByIdea([index], [['0.2.1']], near, 0, 1, 1, 100, 1)).toEqual([]);
  });
});
