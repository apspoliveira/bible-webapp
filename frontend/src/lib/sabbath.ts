import type { BibleBook } from '@/lib/legacy';
import { formatPassage, type Passage } from '@/lib/passage';

/** The week's Sabbath School lesson: the public Adventech API, what the person writes (kept in this browser) and the lesson text. */
export const API = 'https://sabbath-school.adventech.io/api/v2/';
export const LANG = 'pt';
export const PREFS_KEY = 'sabbathSchool.prefs.v1';
export const STUDY_KEY = 'sabbathSchool.study.v1';
const CACHE_PREFIX = 'sabbathSchool.cache.v1:';

export interface Quarterly {
  id: string;
  title: string;
  human_date: string;
  start_date: string;
  end_date: string;
  cover?: string;
  introduction?: string;
  quarterly_group?: { name?: string };
}
export interface LessonRef {
  id: string;
  title: string;
  start_date: string;
  end_date: string;
}
export interface QuarterlyData {
  quarterly: Quarterly;
  lessons: LessonRef[];
}
export interface DayRef {
  /** where the API keeps the day (the English teacher comments live under another language). */
  path?: string;
  id: string;
  title: string;
  date: string;
}
export interface LessonData {
  lesson: LessonRef & { index: string; path: string };
  days: DayRef[];
  pdfs?: { src: string }[];
}
export interface DayRead {
  content: string;
  bible?: { name: string; verses?: Record<string, string> }[];
}

export interface Refs {
  parseVerseAttr(attr: string, verseCount: (b: number, c: number) => number, label: string): Passage[];
  parseDate(text: string): Date | null;
  findCurrent<T extends { start_date: string; end_date?: string }>(items: T[], today?: Date): T | null;
  weekdayLabel(date: string): string;
  sameDay(date: string, today?: Date): boolean;
  sanitizeHtml(html: string): HTMLElement;
  COMMENTARY_IDS: string[];
}
declare global {
  interface Window {
    SabbathSchoolRefs?: Refs;
  }
}
export function refs(): Refs {
  const r = window.SabbathSchoolRefs;
  if (!r) throw new Error('As referências da lição não carregaram.');
  return r;
}

// ---------- small storage helpers ----------

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ---------- the API: it resets connections now and then, so retry and fall back to the copy saved here ----------

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOnce<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !type.includes('json')) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchApi<T>(path: string): Promise<{ data: T; offline: boolean }> {
  let attempt = 0;
  for (;;) {
    try {
      const data = await fetchOnce<T>(API + path);
      writeJson(CACHE_PREFIX + path, { savedAt: Date.now(), data });
      return { data, offline: false };
    } catch (error) {
      if (++attempt < 4) {
        await delay(700 * attempt * attempt);
        continue;
      }
      const cached = readJson<{ data?: T } | null>(CACHE_PREFIX + path, null);
      if (cached?.data) return { data: cached.data, offline: true };
      throw error;
    }
  }
}

// ---------- answers, notes and progress ----------

export interface LessonStudy {
  read: Record<string, number>;
  answers: Record<string, string>;
  notes: Record<string, string>;
  general: string;
  updatedAt?: number;
}

export function readStudy(lessonIndex: string): LessonStudy {
  const entry = readJson<Record<string, Partial<LessonStudy>>>(STUDY_KEY, {})[lessonIndex];
  return { read: {}, answers: {}, notes: {}, general: '', ...entry };
}

/** Saves one lesson's study; false when the browser refuses (storage full or blocked). */
export function saveStudy(lessonIndex: string, study: LessonStudy): boolean {
  const all = readJson<Record<string, LessonStudy>>(STUDY_KEY, {});
  all[lessonIndex] = { ...study, updatedAt: Date.now() };
  return writeJson(STUDY_KEY, all);
}

export const answerKey = (dayId: string, i: number) => `${dayId}.${i}`;

// ---------- dates ----------

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** "05/12/2026" → "5 dez" */
export function shortDay(date: string): string {
  const d = refs().parseDate(date);
  return d ? `${d.getDate()} ${MONTHS[d.getMonth()]}` : date;
}
/** The API adds days that are not weekdays (id "teacher-comments", dated like the Friday): they get a name, not a repeated date. */
export function isExtraDay(day: { id: string }): boolean {
  return !/^\d+$/.test(day.id);
}
export function dayLabel(day: { id: string; date: string }): string {
  return day.id === "teacher-comments" ? "Professor" : shortDay(day.date);
}
export function formatDateRange(start: string, end: string): string {
  const a = refs().parseDate(start);
  const b = refs().parseDate(end);
  if (!a || !b) return `${start} – ${end}`;
  const month = (d: Date) => d.toLocaleDateString('pt-PT', { month: 'long' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} de ${month(b)}` : `${a.getDate()} de ${month(a)} – ${b.getDate()} de ${month(b)}`;
}

// ---------- the lesson text of one day ----------

export interface Egw {
  book: string;
  pages: string;
  quote: string;
}
export interface DayInfo {
  /** The questions (paragraphs with a <code> label). */
  questions: string[];
  /** Every passage the day cites, in order (repeats kept). */
  passages: Passage[];
  egw: Egw[];
}

const EGW_RE = /[–—-]\s*(?:Ellen G\.\s*White,\s*)?([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^,–—]{2,80}?),\s*(pp?\.\s*\d+(?:\s*[-–]\s*\d+)?(?:\s*(?:,|e)\s*\d+(?:\s*[-–]\s*\d+)?)*)/;

export function questionsOf(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('p')].filter((p) => !!p.querySelector('code'));
}

export function verseLinksOf(root: ParentNode): HTMLAnchorElement[] {
  return [...root.querySelectorAll<HTMLAnchorElement>('a.verse')];
}

/** Ellen G. White quotations: "“…” – Ellen G. White, Patriarcas e Profetas, pp. 77-78, ed. …" */
export function egwQuotes(root: ParentNode): Egw[] {
  const found: Egw[] = [];
  root.querySelectorAll('p, blockquote').forEach((node) => {
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!/Ellen G\. White|ed\. P\. SerVir|^“/.test(text)) return;
    const match = EGW_RE.exec(text);
    if (!match) return;
    let quote = text.slice(0, match.index).trim();
    const open = quote.indexOf('“');
    if (open > 0) quote = quote.slice(open); // drop the lesson's lead-in sentence
    if (quote.length < 20) return;
    found.push({ book: match[1].trim(), pages: match[2].trim().replace(/[,\s]+$/, ''), quote });
  });
  return found;
}

export function verseCountOf(books: BibleBook[]) {
  return (bookIdx: number, chapter: number) => books[bookIdx]?.chapters[chapter - 1]?.length ?? 0;
}

export function passagesOfLinks(root: ParentNode, books: BibleBook[]): Passage[] {
  const count = verseCountOf(books);
  return verseLinksOf(root).flatMap((a) => refs().parseVerseAttr(a.getAttribute('verse') ?? '', count, a.textContent ?? ''));
}

/** The text of one day, cleaned (third-party HTML) and ready to show. */
export function dayRoot(day: DayRead): HTMLElement {
  const root = refs().sanitizeHtml(day.content);
  root.className = 'ss-content';
  return root;
}

export function infoOf(day: DayRead, books: BibleBook[]): DayInfo {
  const root = dayRoot(day);
  return {
    questions: questionsOf(root).map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim()),
    passages: passagesOfLinks(root, books),
    egw: egwQuotes(root),
  };
}

/** The versions (ARC, NVI…) the lesson itself carries for a verse attribute. */
export function versionsFor(days: Record<string, DayRead>, attr: string, dayId?: string): { name: string; html: string }[] {
  const sources = dayId ? [days[dayId]] : Object.values(days);
  const out: { name: string; html: string }[] = [];
  for (const day of sources) {
    for (const bible of day?.bible ?? []) {
      const html = bible.verses?.[attr];
      if (html && !out.some((v) => v.name === bible.name)) out.push({ name: bible.name, html });
    }
  }
  return out;
}

// ---------- the quarter and the lesson to open ----------

/** Default edition: the one chosen last time (by suffix: '', '-pt', '-cq'), otherwise the Portugal edition when it exists. */
export function defaultQuarterly(index: Quarterly[], today = new Date()): string | null {
  const current = refs().findCurrent(index, today);
  if (!current) return null;
  const prefix = current.id.slice(0, 7);
  const prefs = readJson<{ edition?: string }>(PREFS_KEY, {});
  for (const suffix of [prefs.edition, '-pt', ''].filter((s): s is string => typeof s === 'string')) {
    if (index.some((q) => q.id === prefix + suffix)) return prefix + suffix;
  }
  return current.id;
}

export function groupQuarterlies(index: Quarterly[], today = new Date()): { label: string; items: Quarterly[] }[] {
  const current = refs().findCurrent(index, today);
  const prefix = current ? current.id.slice(0, 7) : '';
  return [
    { label: 'Este trimestre', items: index.filter((q) => q.id.slice(0, 7) === prefix) },
    { label: 'Outros trimestres', items: index.filter((q) => q.id.slice(0, 7) !== prefix) },
  ].filter((g) => g.items.length);
}

// ---------- the Markdown export ----------

/** The study as a Markdown file: questions with the answers, notes of each day and the week's notes. */
export function exportMarkdown(input: {
  quarterly: Quarterly;
  data: LessonData;
  days: Record<string, DayRead>;
  study: LessonStudy;
  /** Related passages for one question (when the paragraph search is ready). */
  related?: (dayId: string, question: HTMLElement, root: HTMLElement) => Passage[];
  books: BibleBook[];
}): { name: string; text: string } {
  const { quarterly, data, days, study, books } = input;
  const l = data.lesson;
  const lines = [`# ${l.title}`, '', `*${quarterly.title} — Lição ${Number(l.id)} (${formatDateRange(l.start_date, l.end_date)})*`, ''];
  data.days.forEach((d, n) => {
    lines.push(`## ${refs().weekdayLabel(d.date)} — ${d.title}${study.read[d.id] ? ' ✓' : ''}`, '');
    const day = days[d.id];
    if (day) {
      const root = dayRoot(day);
      if (n === 0) {
        const golden = root.querySelector('blockquote');
        if (golden) lines.push(`> ${(golden.textContent ?? '').replace(/\s+/g, ' ').trim()}`, '');
      }
      questionsOf(root).forEach((p, i) => {
        lines.push(`**${(p.textContent ?? '').replace(/\s+/g, ' ').trim()}**`, '');
        lines.push((study.answers[answerKey(d.id, i)] ?? '').trim() || '_(sem resposta)_', '');
        const related = input.related?.(d.id, p, root) ?? [];
        if (related.length) lines.push(`Textos relacionados: ${related.map((r) => formatPassage(r, books)).join('; ')}`, '');
      });
    }
    const note = (study.notes[d.id] ?? '').trim();
    if (note) lines.push(`**Notas:** ${note}`, '');
  });
  if (study.general.trim()) lines.push('## Notas da semana', '', study.general.trim(), '');
  return { name: `escola-sabatina-${quarterly.id}-licao-${l.id}.md`, text: lines.join('\n') };
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}
