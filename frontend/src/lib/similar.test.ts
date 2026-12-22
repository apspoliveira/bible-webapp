import { describe, expect, it } from 'vitest';
import { similarByStrong } from './similar';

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
