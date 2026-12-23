import type { BibleBook } from './legacy';

export type Ref = [bookIdx: number, chapter: number, verse: number];

/** The verse after (1) or before (-1), going on into the next chapter and book; null at the ends of the Bible. */
export function stepVerse(books: BibleBook[], [b, c, v]: Ref, step: 1 | -1): Ref | null {
  const length = (book: number, chapter: number) => books[book]?.chapters[chapter - 1]?.length ?? 0;
  if (v + step >= 1 && v + step <= length(b, c)) return [b, c, v + step];
  let book = b;
  let chapter = c + step;
  while (books[book]) {
    if (chapter >= 1 && chapter <= books[book].chapters.length) {
      if (length(book, chapter)) return [book, chapter, step === 1 ? 1 : length(book, chapter)];
      chapter += step;
    } else {
      book += step;
      chapter = step === 1 ? 1 : (books[book]?.chapters.length ?? 0);
    }
  }
  return null;
}
