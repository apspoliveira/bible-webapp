import { describe, expect, it } from 'vitest';
import { matchRank, type Entry } from './theme-search';

const entry = (text: string) => ({ text: ` ${text} ` }) as unknown as Entry;

describe('matchRank', () => {
  it('ranks the whole name first, then a start, then a word, then inside a word', () => {
    expect(matchRank(entry('fe'), ['fe'])).toBe(0);
    expect(matchRank(entry('fe em jesus'), ['fe'])).toBe(1);
    expect(matchRank(entry('a fe viva'), ['fe'])).toBe(2);
    expect(matchRank(entry('manifestacao'), ['festa'])).toBe(3);
    expect(matchRank(entry('misericordia'), ['cordia'])).toBe(3);
  });

  it('short words match only as whole words', () => {
    expect(matchRank(entry('confessar'), ['fe'])).toBeNull();
  });

  it('what was typed ranks before its translations', () => {
    expect(matchRank(entry('faith'), ['fe', 'faith'])).toBeCloseTo(0.2);
    expect(matchRank(entry('fe'), ['fe', 'faith'])).toBe(0);
  });

  it('returns null when nothing matches', () => {
    expect(matchRank(entry('oracao'), ['sabado'])).toBeNull();
  });
});
