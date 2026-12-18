import { formatRef, utils, type ExploreResult, type Options, type Start, type Weights } from '@/lib/crossrefs';
import { loadGroups, type BibleBook } from '@/lib/legacy';

export const WEIGHTS_KEY = 'crossrefsWeights.v1';
export const DEFAULT_WEIGHTS: Weights = { coloredWord: 1, divineTerm: 1, synonym: 1, strong: 1, incoming: 1 };

export interface Passage {
  bookIdx: number;
  chapter: number;
  verse: number;
  endChapter: number;
  endVerse: number;
  wholeChapter: boolean;
}

export interface Run {
  start: Start;
  result: ExploreResult;
  options: Options;
}

export async function load() {
  // The TSK index (~4 MB) and the colour ranking load when a search needs them, not with the page.
  await loadGroups(['bible', 'refs', 'memoList', 'crossrefsUtils']);
  return window.BIBLE_PT as BibleBook[];
}

export function describe(books: BibleBook[], p: Passage) {
  const name = books[p.bookIdx].name;
  if (p.wholeChapter) return `${name} ${p.chapter} (capítulo inteiro)`;
  if (p.chapter === p.endChapter) return formatRef(books, p.bookIdx, p.chapter, p.verse, p.endVerse);
  return `${name} ${p.chapter}:${p.verse}-${p.endChapter}:${p.endVerse}`;
}

export function readWeights(): Weights {
  try {
    const saved = localStorage.getItem(WEIGHTS_KEY);
    if (saved) return utils().normalizeWeights(JSON.parse(saved));
  } catch {
    /* ignore */
  }
  return DEFAULT_WEIGHTS;
}

export function memoItem(r: { bookIdx: number; chapter: number; verseStart: number; verseEnd: number; reference: string; from: string }) {
  return {
    bookIdx: r.bookIdx,
    chapter: r.chapter,
    verseStart: r.verseStart,
    verseEnd: r.verseEnd,
    reference: r.reference,
    source: 'crossrefs',
    context: `A partir de ${r.from}`,
  };
}
