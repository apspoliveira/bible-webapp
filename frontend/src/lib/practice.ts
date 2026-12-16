import type { BibleBook } from '@/lib/legacy';

export type Lang = 'pt' | 'ms' | 'en';

export interface VerseRef {
  bookIdx: number;
  /** 0-based, like the saved state of the legacy page. */
  chapterIdx: number;
  verseIdx: number;
}

export interface Settings {
  lookahead: number;
  lenient: boolean;
  wordCount: number;
}

export interface Practice extends VerseRef, Settings {
  lang: Lang;
}

// Same key and shape as src/js/app.js: the progress is shared with the legacy page.
export const PRACTICE_KEY = 'biblePracticeState';

export function bibleFor(lang: Lang): BibleBook[] {
  return (lang === 'pt' ? window.BIBLE_PT : lang === 'ms' ? window.BIBLE_PT_MS : window.BIBLE_KJV) ?? [];
}

/** Loads a translation that is not part of the first load. */
export async function loadBible(lang: Lang): Promise<boolean> {
  if (lang === 'pt' || bibleFor(lang).length) return true;
  return (await window.DataLoader?.load(lang === 'ms' ? 'bible_ms' : 'kjv')) ?? false;
}

const hasVerses = (chapter: string[] | undefined) => !!chapter?.length;

export function firstChapter(book: BibleBook): number {
  return Math.max(0, book.chapters.findIndex(hasVerses));
}

/** Keeps a reference inside what the translation actually has. */
export function clampRef(bible: BibleBook[], ref: VerseRef): VerseRef {
  const bookIdx = Math.min(Math.max(ref.bookIdx || 0, 0), bible.length - 1);
  const book = bible[bookIdx];
  const chapterIdx = hasVerses(book.chapters[ref.chapterIdx]) ? ref.chapterIdx : firstChapter(book);
  const verseIdx = Math.min(Math.max(ref.verseIdx || 0, 0), book.chapters[chapterIdx].length - 1);
  return { bookIdx, chapterIdx, verseIdx };
}

/** Previous / next verse, crossing chapters and books (and wrapping around). */
export function stepRef(bible: BibleBook[], ref: VerseRef, direction: 1 | -1): VerseRef {
  let { bookIdx, chapterIdx } = ref;
  const verseIdx = ref.verseIdx + direction;
  if (verseIdx >= 0 && verseIdx < bible[bookIdx].chapters[chapterIdx].length) return { bookIdx, chapterIdx, verseIdx };
  do {
    chapterIdx += direction;
    if (chapterIdx < 0) {
      bookIdx = (bookIdx - 1 + bible.length) % bible.length;
      chapterIdx = bible[bookIdx].chapters.length - 1;
    } else if (chapterIdx >= bible[bookIdx].chapters.length) {
      bookIdx = (bookIdx + 1) % bible.length;
      chapterIdx = 0;
    }
  } while (!hasVerses(bible[bookIdx].chapters[chapterIdx]));
  return { bookIdx, chapterIdx, verseIdx: direction > 0 ? 0 : bible[bookIdx].chapters[chapterIdx].length - 1 };
}

export function randomRef(bible: BibleBook[]): VerseRef {
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  const bookIdx = Math.floor(Math.random() * bible.length);
  const book = bible[bookIdx];
  const chapterIdx = pick(book.chapters.map((c, i) => (hasVerses(c) ? i : -1)).filter((i) => i >= 0));
  return { bookIdx, chapterIdx, verseIdx: Math.floor(Math.random() * book.chapters[chapterIdx].length) };
}

export function loadPractice(): Practice {
  let saved: Partial<Practice> = {};
  try {
    saved = JSON.parse(localStorage.getItem(PRACTICE_KEY) || '{}') || {};
  } catch {
    /* unreadable: start from Genesis 1:1 */
  }
  return {
    lang: saved.lang === 'ms' || saved.lang === 'en' ? saved.lang : 'pt',
    bookIdx: saved.bookIdx || 0,
    chapterIdx: saved.chapterIdx || 0,
    verseIdx: saved.verseIdx || 0,
    lookahead: typeof saved.lookahead === 'number' ? saved.lookahead : 5,
    lenient: typeof saved.lenient === 'boolean' ? saved.lenient : true,
    wordCount: typeof saved.wordCount === 'number' ? saved.wordCount : 1,
  };
}

export function savePractice(practice: Practice) {
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(practice));
  } catch {
    /* private mode */
  }
}
