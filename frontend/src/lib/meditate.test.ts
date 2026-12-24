import { describe, expect, it } from 'vitest';
import { hintOf, keyWords, norm, verseWords } from './meditate';

describe('meditate', () => {
  it('compares words without case, accents or punctuation', () => {
    expect(norm('Não,')).toBe('nao');
    expect(norm('«Deus»')).toBe('deus');
  });
  it('splits a verse and drops braces notes', () => {
    expect(verseWords('Porque {nota} Deus amou — o mundo')).toEqual(['Porque', 'Deus', 'amou', 'o', 'mundo']);
  });
  it('picks the longest distinct words, in verse order', () => {
    const list = verseWords('Porque Deus amou o mundo de tal maneira que deu o seu Filho unigénito');
    expect(keyWords(list, 3).map((i) => list[i])).toEqual(['Porque', 'maneira', 'unigénito']);
  });
  it('shows the letters of a hint', () => {
    expect(hintOf('“Deus,', 2)).toBe('De');
    expect(hintOf('Deus', 0)).toBe('');
    expect(hintOf('Deus', 9)).toBe('Deus');
  });
});

import { hiddenSet } from './meditate';
describe('hiddenSet', () => {
  it('hides the asked share, always the same words for a seed', () => {
    const a = hiddenSet(20, 7, 30);
    expect(a.size).toBe(6);
    expect([...hiddenSet(20, 7, 30)]).toEqual([...a]);
    expect([...hiddenSet(20, 7, 60)].length).toBe(12);
    expect([...a].every((i) => hiddenSet(20, 7, 60).has(i))).toBe(true);
  });
});

import { paramOf, planOf } from './meditate';
describe('planOf', () => {
  const list = verseWords('Porque Deus amou o mundo, de tal maneira que deu o seu Filho');
  it('hides alternate words, halves and everything but the start of each clause', () => {
    expect([...planOf('alternadas', 0, list, 1).hidden!]).toEqual([1, 3, 5, 7, 9, 11]);
    expect(planOf('metades', 0, list, 1).hidden!.size).toBe(6);
    expect([...planOf('frases', 0, list, 1).hidden!].includes(5)).toBe(false);
    expect([...planOf('frases', 0, list, 1).hidden!].includes(0)).toBe(false);
  });
  it('reverses the words and types only initials', () => {
    expect(planOf('inverso', 2, list, 1).words[0]).toBe('Filho');
    expect(planOf('soiniciais', 0, list, 1).initialsOnly).toBe(true);
  });
  it('has a parameter only where one makes sense', () => {
    expect(paramOf('copiar', list)).toBeUndefined();
    expect(paramOf('tabpalavras', list)!.max).toBe(list.length);
  });
});
