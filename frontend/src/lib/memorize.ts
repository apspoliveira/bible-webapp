// Logic of the "Decorar num dia" page: pure functions, no DOM.
import { normalize } from './utils';

export interface MemoItem {
  key: string;
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reference: string;
  note?: string;
  mastered?: boolean;
  reviewCount?: number;
  lastReviewedAt?: number | null;
}

type Books = { name: string; chapters: string[][] }[];

/** Text of the passage (all its verses joined by a space). */
export function passageText(books: Books, item: Pick<MemoItem, 'bookIdx' | 'chapter' | 'verseStart' | 'verseEnd'>): string {
  const chapter = books[item.bookIdx]?.chapters[item.chapter - 1] ?? [];
  const out: string[] = [];
  for (let v = item.verseStart; v <= (item.verseEnd || item.verseStart); v++) if (chapter[v - 1]) out.push(chapter[v - 1]);
  return out.join(' ');
}

export const words = (text: string) => text.split(/\s+/).filter(Boolean);

/** The letters of a word without punctuation around it. */
const core = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const cmp = (w: string) => normalize(core(w));

/** "Porque Deus amou o mundo" → "P D a o m": first letter of each word, punctuation kept. */
export function initials(text: string): string {
  return words(text)
    .map((w) => {
      const c = core(w);
      if (!c) return w;
      const i = w.indexOf(c);
      return w.slice(0, i) + [...c][0] + w.slice(i + c.length);
    })
    .join(' ');
}

/** Deterministic pseudo-random order (mulberry32) so a verse hides the same words every time. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shuffled<T>(list: T[], seed: number): T[] {
  const r = rng(seed);
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Indexes of the words to hide for a given percentage (0–100). The order is fixed per verse and
 * nested: raising the level only hides more words, never shows again one that was hidden.
 */
export function hiddenWords(text: string, percent: number): Set<number> {
  const ws = words(text);
  const candidates = ws.map((w, i) => ({ i, ok: core(w).length > 0 })).filter((x) => x.ok).map((x) => x.i);
  const order = shuffled(candidates, seedOf(text));
  const n = Math.round((candidates.length * Math.max(0, Math.min(100, percent))) / 100);
  return new Set(order.slice(0, n));
}

/** Groups of words (3–4 each, never breaking before a one-letter word) to rebuild in order. */
export function chunks(text: string, size = 3): string[] {
  const ws = words(text);
  const out: string[] = [];
  for (let i = 0; i < ws.length; i += size) out.push(ws.slice(i, i + size).join(' '));
  return out;
}

export interface Grade {
  correct: number;
  total: number;
  percent: number;
  /** For each word of the original: 'ok' (said in order) or 'miss'. */
  marks: ('ok' | 'miss')[];
}

/** Compares what was typed with the verse by longest common subsequence of words (accents/case/punctuation ignored). */
export function grade(original: string, typed: string): Grade {
  const a = words(original).map(cmp);
  const b = words(typed).map(cmp).filter(Boolean);
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const marks: ('ok' | 'miss')[] = a.map(() => 'miss');
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      marks[i] = 'ok';
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  const correct = marks.filter((m) => m === 'ok').length;
  return { correct, total: a.length, percent: a.length ? Math.round((correct / a.length) * 100) : 0, marks };
}

export interface Slot {
  /** Minutes after the start of the day. */
  at: number;
  title: string;
  what: string;
}

/** Spaced retrieval over one day: expanding gaps (10 min, 1 h, 3 h, evening) plus a morning check. */
export const DAY_PLAN: Slot[] = [
  { at: 0, title: 'Agora: construir', what: 'Ouvir, ler em voz alta e ligar cada versículo a uma imagem. Sem pressa: o objetivo é compreender e visualizar.' },
  { at: 10, title: '+10 minutos: lacunas', what: 'Lacunas progressivas até 50%. Tentar lembrar antes de espreitar.' },
  { at: 60, title: '+1 hora: primeiras letras', what: 'Só as primeiras letras de cada palavra e depois a ordem das frases.' },
  { at: 180, title: '+3 horas: escrever de memória', what: 'Escrever cada versículo sem olhar. Os que falharem voltam à fila.' },
  { at: 600, title: 'Ao fim do dia: tudo seguido', what: 'Recitar a lista toda, em voz alta, por ordem e depois ao acaso.' },
  { at: 720, title: 'Antes de dormir: ouvir uma vez', what: 'Uma audição calma. O sono consolida o que foi aprendido hoje.' },
];

/** Verses per block: chunking keeps each block within what working memory holds (about 4–7 items). */
export function blocksOf<T>(list: T[], size = 5): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Reference options for "which verse is this?": the right one plus up to 3 others from the list. */
export function referenceOptions(items: MemoItem[], rightKey: string, seed: number): MemoItem[] {
  const others = shuffled(items.filter((i) => i.key !== rightKey), seed).slice(0, 3);
  const right = items.find((i) => i.key === rightKey);
  return right ? shuffled([right, ...others], seed + 1) : others;
}
