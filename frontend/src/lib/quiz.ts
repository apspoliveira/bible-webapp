import raw from '@/data/quiz-nt.tsv?raw';
import rawHard from '@/data/quiz-nt-dificil.tsv?raw';
import rawArc from '@/data/quiz-nt-arc.tsv?raw';
import rawArcOld from '@/data/quiz-at-arc.tsv?raw';
import rawCourse from '@/data/quiz-nt-disciplina.tsv?raw';
import englishIndexJson from '@/data/quiz-en/index.json';

/** One multiple-choice question; `ref` points at the verse that answers it (shown after the answer). */
export interface Question {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  correct: string;
  wrong: string[];
  /** Shown after the answer (a remark about the question, e.g. where the course's key differs from the Bible). */
  note?: string;
}

export function parseQuiz(tsv: string): Question[] {
  return tsv
    .split('\n')
    .filter((line) => line.trim())
    .map((line, i) => {
      const [book, ref, text, correct, w1, w2, w3] = line.split('\t');
      const [chapter, verse] = ref.split(':').map(Number);
      return { id: `${book}.${ref}.${i}`, book, chapter, verse, text, correct, wrong: [w1, w2, w3] };
    });
}

/** Lines with a variable number of answers: book, chapter:verse, question, correct, wrong answers joined by «|», note. */
function parseVariable(tsv: string, prefix: string): Question[] {
  return tsv
    .split('\n')
    .filter((line) => line.trim())
    .map((line, i) => {
      const [book, ref, text, correct, wrong, note] = line.split('\t');
      const [chapter, verse] = ref.split(':').map(Number);
      return { id: `${prefix}.${book}.${ref}.${i}`, book, chapter, verse, text, correct, wrong: wrong.split('|'), note: note || undefined };
    });
}

/**
 * The normal Portuguese bank: the simple New Testament questions written for this app (four answers) plus the 1 319 from
 * RomuloCSR/quiz-biblico-arc1911 (GPL-3.0, three answers each, with a "what to learn" note): 435 of the New Testament and
 * 884 of the Old (scripts: quiz-at-arc.tsv was built from its perguntas/livros/*.json, one file per book).
 */
export const QUESTIONS: Question[] = [...parseQuiz(raw), ...parseVariable(rawArc, 'a'), ...parseVariable(rawArcOld, 'a')];

/** The harder Portuguese bank (written for this app and checked against the verse text). */
export const QUESTIONS_HARD: Question[] = parseQuiz(rawHard).map((q) => ({ ...q, id: `d.${q.id}` }));

/**
 * Questions from the user's own course (Introdução ao Novo Testamento): true/false and multiple choice with 2 to 4
 * answers.
 */
export const QUESTIONS_COURSE: Question[] = parseVariable(rawCourse, 'c');

export type Level = 'normal' | 'hard' | 'english' | 'course';

/**
 * The English bank: one JSON per book under data/quiz-en, built by scripts/import_quiz_english.py (New Testament, from five
 * sources) and scripts/import_quiz_english_ot.py (Old Testament, from three CC BY / MIT sources) (see the note on the quiz page). Only the chosen book is loaded.
 */
export const englishIndex: { name: string; file: string; count: number }[] = englishIndexJson;
const englishFiles = import.meta.glob<{ default: [number, number, string, string, string[], string?][] }>('@/data/quiz-en/[0-9]*.json');

export async function loadEnglishQuestions(book: string | null): Promise<Question[]> {
  const entries = englishIndex.filter((e) => book === null || e.name === book);
  const loaded = await Promise.all(
    entries.map(async (e) => {
      const load = englishFiles[`/src/data/quiz-en/${e.file}.json`];
      const { default: rows } = await load();
      return rows.map(([chapter, verse, text, correct, wrong, note], i) => ({ id: `en.${e.file}.${i}`, book: e.name, chapter, verse, text, correct, wrong, note }));
    }),
  );
  return loaded.flat();
}

/** Books in canonical order with their number of questions. */
export function booksWithCounts(questions: Question[] = QUESTIONS): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(q.book, (counts.get(q.book) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count }));
}

export function shuffle<T>(list: T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The four answers in random order; `answer` is the index of the right one. */
export function optionsOf(q: Question, random: () => number = Math.random): { options: string[]; answer: number } {
  const options = shuffle([q.correct, ...q.wrong], random);
  return { options, answer: options.indexOf(q.correct) };
}

/** A round: up to `limit` random questions of one book, or ten random ones from every book when `book` is null. */
export function pick(book: string | null, random: () => number = Math.random, all: Question[] = QUESTIONS, limit = 20): Question[] {
  return book ? shuffle(all.filter((q) => q.book === book), random).slice(0, limit) : shuffle(all, random).slice(0, 10);
}

const KEY = 'quiz.nt.v1';
export interface Result {
  best: number;
  total: number;
  last: number;
}

export function readResults(): Record<string, Result> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, Result>;
  } catch {
    return {};
  }
}

export function saveResult(key: string, score: number, total: number): Record<string, Result> {
  const all = readResults();
  const previous = all[key];
  all[key] = { best: Math.max(previous?.best ?? 0, score), total, last: score };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* the quiz still works; the best score is just not kept */
  }
  return all;
}
