import { BELIEFS, type Belief, type LibraryWork } from '@/data/crencas';
import { BELIEF_PROOFS } from '@/data/crencas-proof';
import { parseReference } from '@/lib/bible-nav';
import type { BibleBook } from '@/lib/legacy';
import type { Passage } from '@/lib/passage';
import { QUESTIONS, QUESTIONS_COURSE, QUESTIONS_HARD, loadEnglishQuestions, type Question } from '@/lib/quiz';
import { loadWritten, type WrittenQuestion } from '@/lib/written';

/** Does the verse range [from, to] of `chapter` touch the passage? `from` 0 means the whole chapter. */
function touches(p: Passage, chapter: number, from: number, to: number): boolean {
  if (chapter < p.chapter || chapter > p.chapterEnd) return false;
  if (from === 0) return true;
  if (chapter === p.chapter && to < p.verseStart) return false;
  if (chapter === p.chapterEnd && from > p.verseEnd) return false;
  return true;
}

/** The beliefs whose references (the church's own list, see scripts/build_belief_proofs.py) include part of the passage. */
export function beliefsForPassage(p: Passage): Belief[] {
  return BELIEFS.filter((b) => (BELIEF_PROOFS[b.n] ?? []).some(([book, chapter, from, to]) => book === p.bookIdx && touches(p, chapter, from, to)));
}

/** The key texts of a belief as passages (the ones the study panel opens). */
export function beliefPassages(books: BibleBook[], belief: Belief): { text: string; passage: Passage }[] {
  return belief.texts.flatMap((text) => {
    const ref = parseReference(books, text);
    return ref ? [{ text, passage: { bookIdx: ref.book, chapter: ref.chapter, verseStart: ref.from || 1, chapterEnd: ref.chapter, verseEnd: ref.to || ref.from || 1 } }] : [];
  });
}

/** The works of the library that the matching beliefs list, once each. */
export function worksForBeliefs(beliefs: Belief[]): (LibraryWork & { beliefs: number[] })[] {
  const map = new Map<string, LibraryWork & { beliefs: number[] }>();
  for (const b of beliefs) {
    for (const w of b.library) {
      const entry = map.get(w.id) ?? { ...w, beliefs: [] };
      entry.beliefs.push(b.n);
      map.set(w.id, entry);
    }
  }
  return [...map.values()];
}

const inside = (p: Passage, chapter: number, verse: number, lastVerse = verse) =>
  p.chapter === p.chapterEnd ? chapter === p.chapter && lastVerse >= p.verseStart && verse <= p.verseEnd : touches(p, chapter, verse, lastVerse);

/** The quiz questions (Portuguese banks; the English bank of the book is added by `quizForPassage`) tied to a verse of the passage. */
export function localQuizForPassage(p: Passage, book: string): Question[] {
  return [...QUESTIONS, ...QUESTIONS_HARD, ...QUESTIONS_COURSE].filter((q) => q.book === book && inside(p, q.chapter, q.verse));
}

export async function quizForPassage(p: Passage, book: string): Promise<Question[]> {
  const english = (await loadEnglishQuestions(book)).filter((q) => inside(p, q.chapter, q.verse));
  return [...localQuizForPassage(p, book), ...english];
}

/** The written-answer questions of the book that deal with the passage. */
export async function writtenForPassage(p: Passage, book: string): Promise<WrittenQuestion[]> {
  return (await loadWritten(book)).filter((q) => inside(p, q.chapter, q.verse, q.lastVerse));
}
