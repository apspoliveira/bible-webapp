import type { ParaResult } from './paragraph-bible';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { BibleBook } from '@/lib/legacy';
import { formatPassage, passageKey, type Passage, type VerseId } from '@/lib/passage';
import { useLessonCtx } from './lesson-context';

export interface DeepDay {
  id: string;
  label: string;
  title: string;
  text: string;
  passages: Passage[];
  root: HTMLElement;
}

export const GROUPS = ['tsk', 'tcr', 'hebrew', 'greek', 'easton_pt'];
export const ORDER = ['cited', 'support', 'paragraph', 'bridges'] as const;
export type ListId = (typeof ORDER)[number];

// Portuguese function words that also exist as dictionary headwords.
export const STOPWORDS = new Set(
  ('os as um uma uns umas de do da dos das em no na nos nas ao aos que se sua seu suas seus por para com sem sob mas nem ou ja nao sim isto isso aquilo este esta esse essa ele ela eles elas nos vos lhe lhes tal tao mais menos muito pouco todo toda todos todas outro outra cada qual quem onde quando como porque pois entao ainda tambem so ser estar ter haver foi era sao vez').split(' '),
);
export const normalize = (text: string) => String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
export function countOccurrences(haystack: string, term: string): number {
  const t = normalize(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return t ? (haystack.match(new RegExp(`(^|[^a-z0-9])${t}(?=[^a-z0-9]|$)`, 'g'))?.length ?? 0) : 0;
}
export const single = (v: VerseId): Passage => ({ bookIdx: v.bookIdx, chapter: v.chapter, verseStart: v.verse, chapterEnd: v.chapter, verseEnd: v.verse });
export const spanOf = (a: Passage, b: Passage) => [a.chapter * 1000 + a.verseStart, a.chapterEnd * 1000 + a.verseEnd, b.chapter * 1000 + b.verseStart, b.chapterEnd * 1000 + b.verseEnd];
export function overlaps(p: Passage, r: Passage) {
  if (p.bookIdx !== r.bookIdx) return false;
  const [a1, a2, b1, b2] = spanOf(p, r);
  return a1 <= b2 && b1 <= a2;
}
export function insideAny(passages: Passage[], b: number, c: number, v: number) {
  return passages.some((p) => p.bookIdx === b && c * 1000 + v >= p.chapter * 1000 + p.verseStart && c * 1000 + v <= p.chapterEnd * 1000 + p.verseEnd);
}

export function Card({ title, icon, subtitle, children }: { title: string; icon: ReactNode; subtitle?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <h3 className="mb-1 flex items-center gap-2 font-serif text-xl font-semibold">
        <span className="text-primary" aria-hidden>{icon}</span> {title}
      </h3>
      {subtitle && <p className="mb-3 text-sm text-muted">{subtitle}</p>}
      {children}
    </section>
  );
}

/** A reference as a button that opens the study of that passage in the side panel. */
export function Chip({ p, books, note }: { p: Passage; books: BibleBook[]; note?: ReactNode }) {
  const ctx = useLessonCtx();
  return (
    <button type="button" className="min-h-8 rounded-lg border border-border bg-surface-2 px-2.5 text-sm font-medium text-primary hover:bg-surface focus-visible:outline-2 focus-visible:outline-primary" onClick={() => ctx.open([p], formatPassage(p, books))}>
      {formatPassage(p, books)}
      {note}
    </button>
  );
}
export function Chips({ list, books, max }: { list: Passage[]; books: BibleBook[]; max?: number }) {
  const shown = max ? list.slice(0, max) : list;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map((p) => <Chip key={passageKey(p)} p={p} books={books} />)}
      {max && list.length > max && <span className="text-sm text-muted">+{list.length - max}</span>}
    </div>
  );
}
export const Ref = ({ p, books }: { p: Passage; books: BibleBook[] }) => <Chip p={p} books={books} />;

/** Items drawn in steps (a glossary can have hundreds). */
export function Chunked<T>({ items, render, step = 40 }: { items: T[]; render: (item: T, i: number) => ReactNode; step?: number }) {
  const [n, setN] = useState(step);
  return (
    <div className="grid gap-1.5">
      {items.slice(0, n).map(render)}
      {n < items.length && <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => setN((x) => x + step)}>Mostrar mais ({items.length - n})</Button>}
    </div>
  );
}

// ---------- the lesson's videos (from the channel listings) ----------

export interface Reading {
  day: DeepDay;
  paragraphs: { text: string; question: boolean; results: ParaResult[] }[];
}
