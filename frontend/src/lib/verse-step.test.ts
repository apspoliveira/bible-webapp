import { describe, expect, it } from 'vitest';
import { stepVerse } from './verse-step';

const books = [
  { name: 'A', abbrev: 'a', chapters: [['1', '2'], ['1']] },
  { name: 'B', abbrev: 'b', chapters: [['1', '2', '3']] },
];

describe('stepVerse', () => {
  it('goes on into the next chapter and book, and back', () => {
    expect(stepVerse(books, [0, 1, 2], 1)).toEqual([0, 2, 1]);
    expect(stepVerse(books, [0, 2, 1], 1)).toEqual([1, 1, 1]);
    expect(stepVerse(books, [1, 1, 1], -1)).toEqual([0, 2, 1]);
    expect(stepVerse(books, [0, 2, 1], -1)).toEqual([0, 1, 2]);
  });
  it('stops at the ends of the Bible', () => {
    expect(stepVerse(books, [0, 1, 1], -1)).toBeNull();
    expect(stepVerse(books, [1, 1, 3], 1)).toBeNull();
  });
});
