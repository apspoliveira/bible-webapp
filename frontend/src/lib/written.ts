import indexJson from '@/data/escrita/index.json';

/** A question answered by writing: the model answer is optional (the user's own prompts have none). */
export interface WrittenQuestion {
  id: string;
  book: string;
  chapter: number;
  verse: number;
  lastVerse: number;
  text: string;
  model?: string;
  minWords?: number;
  maxWords?: number;
  /** The user's own prompt, kept in this browser. */
  custom?: boolean;
  /** Set when the question and its model answer are in English (the Portuguese translation does not cover the book). */
  lang?: 'en';
}

export const writtenIndex = indexJson as { name: string; file: string; count: number; lang?: 'en' }[];

/** The first 39 books of the index are the Old Testament. */
export const OLD_TESTAMENT_BOOKS = 39;

const files = import.meta.glob('@/data/escrita/[0-9]*.json', { import: 'default' }) as Record<string, () => Promise<[number, number, number, string, string][]>>;

/** Loads the questions of one book (or of all of them, mixed) from the Portuguese unfoldingWord Translation Questions. */
export async function loadWritten(book: string | null): Promise<WrittenQuestion[]> {
  const wanted = writtenIndex.filter((b) => book === null || b.name === book);
  const lists = await Promise.all(
    wanted.map(async (b) => {
      const load = Object.entries(files).find(([path]) => path.endsWith(`/${b.file}.json`))?.[1];
      const rows = load ? await load() : [];
      return rows.map(([chapter, verse, lastVerse, text, model], i) => ({ id: `w.${b.file}.${i}`, book: b.name, chapter, verse, lastVerse, text, model, lang: b.lang }));
    }),
  );
  return lists.flat();
}

const STOP = new Set(
  'para pelo pela pelos pelas como mais mas que quem qual quais quando onde porque pois isso isto esse essa esses essas este esta estes estas aquele aquela dele dela deles delas seu sua seus suas nos nas uns umas com sem sob sobre entre ate foi ser era eram sao esta estao tem tinha tinham tambem ainda assim cada todo toda todos todas muito pouco outro outra outros outras nao sim ele ela eles elas voce vos nos'.split(' '),
);

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Content words of a text as [stem, word as written]; the stem is the first five letters, so «justificado» matches «justificada». */
function terms(text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const word of text.toLowerCase().match(/\p{L}+/gu) ?? []) {
    const flat = plain(word);
    if (flat.length < 4 || STOP.has(flat)) continue;
    const stem = flat.slice(0, 5);
    if (!found.has(stem)) found.set(stem, word);
  }
  return found;
}

export type Band = 'good' | 'partial' | 'low';

export interface LocalCheck {
  words: number;
  /** Ideas of the model answer found in the answer (the words of the question don't count). */
  covered: string[];
  missing: string[];
  coverage: number;
  band: Band;
}

export const countWords = (text: string) => (text.match(/\p{L}[\p{L}'’-]*/gu) ?? []).length;

/**
 * Compares the answer with the model answer, word by word. It counts ideas; it cannot tell whether the answer is right
 * (an answer that contradicts the model can still share its words), so the page shows the model answer next to it.
 */
export function checkAnswer(answer: string, question: string, model: string): LocalCheck {
  const given = terms(answer);
  const asked = terms(question);
  const wanted = [...terms(model)].filter(([stem]) => !asked.has(stem));
  const covered = wanted.filter(([stem]) => given.has(stem)).map(([, word]) => word);
  const missing = wanted.filter(([stem]) => !given.has(stem)).map(([, word]) => word);
  const coverage = wanted.length ? covered.length / wanted.length : 0;
  return { words: countWords(answer), covered, missing, coverage, band: coverage >= 0.7 ? 'good' : coverage >= 0.4 ? 'partial' : 'low' };
}

/** Where a word count stands against the asked range. */
export function lengthStatus(words: number, min?: number, max?: number): 'short' | 'ok' | 'long' {
  if (min && words < min) return 'short';
  if (max && words > max) return 'long';
  return 'ok';
}

const CUSTOM_KEY = 'quiz.written.custom.v1';

export function readCustom(): WrittenQuestion[] {
  try {
    const list = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((q) => q && typeof q.text === 'string' && typeof q.book === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCustom(list: WrittenQuestion[]) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch {
    /* storage full or blocked: the prompts simply are not kept */
  }
}

/** The prompt of the user's course shown on the Moodle page (Romans 14:1-6): the model answer is theirs to write. */
export const COURSE_PROMPTS: WrittenQuestion[] = [
  {
    id: 'course.rom.14',
    book: 'Romanos',
    chapter: 14,
    verse: 1,
    lastVerse: 6,
    text: 'Leia Romanos 14:1-6 e responda: 1. Paulo defende comer tudo, mesmo carne impura? 2. Paulo elimina o sábado? Porquê e porquê não?',
    minWords: 150,
    maxWords: 200,
    custom: true,
  },
];

const WRITTEN_RESULTS_KEY = 'quiz.written.v1';
export interface WrittenResults {
  [book: string]: { right: number; almost: number; wrong: number };
}

export function readWrittenResults(): WrittenResults {
  try {
    return JSON.parse(localStorage.getItem(WRITTEN_RESULTS_KEY) ?? '{}') || {};
  } catch {
    return {};
  }
}

export function saveWrittenResult(book: string, mark: 'right' | 'almost' | 'wrong') {
  const all = readWrittenResults();
  const row = all[book] ?? { right: 0, almost: 0, wrong: 0 };
  row[mark] += 1;
  try {
    localStorage.setItem(WRITTEN_RESULTS_KEY, JSON.stringify({ ...all, [book]: row }));
  } catch {
    /* ignore */
  }
}
