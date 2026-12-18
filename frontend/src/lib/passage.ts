import type { BibleBook } from '@/lib/legacy';

/** A passage of the Bible, possibly across chapters (what src/js/sabbath-school-refs.js calls a passage). */
export interface Passage {
  bookIdx: number;
  chapter: number;
  verseStart: number;
  chapterEnd: number;
  verseEnd: number;
}

export interface VerseId {
  bookIdx: number;
  chapter: number;
  verse: number;
}

/** "42.3.16.3.16" (the key the legacy pages put in links). */
export function passageFromKey(key: string | null | undefined): Passage | null {
  const n = String(key ?? '').split('.').map(Number);
  if (n.length !== 5 || n.some(Number.isNaN)) return null;
  return { bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[3], verseEnd: n[4] };
}

/** "42.3.16" or "42.3.16.18" (book.chapter.verse[.endVerse]). */
export function passageFromRef(ref: string | null | undefined): Passage | null {
  const n = String(ref ?? '').split('.').map(Number);
  if (n.length < 3 || n.some(Number.isNaN)) return null;
  return { bookIdx: n[0], chapter: n[1], verseStart: n[2], chapterEnd: n[1], verseEnd: n[3] || n[2] };
}

export function passageKey(p: Passage): string {
  return [p.bookIdx, p.chapter, p.verseStart, p.chapterEnd, p.verseEnd].join('.');
}

export function formatPassage(p: Passage, books: BibleBook[]): string {
  const name = books[p.bookIdx]?.name ?? `#${p.bookIdx}`;
  const text = `${name} ${p.chapter}:${p.verseStart}`;
  if (p.chapterEnd !== p.chapter) return `${text}–${p.chapterEnd}:${p.verseEnd}`;
  if (p.verseEnd !== p.verseStart) return `${text}-${p.verseEnd}`;
  return text;
}

/** Text of one verse (empty when the translation lacks it). */
export function verseText(bible: BibleBook[] | undefined, bookIdx: number, chapter: number, verse: number): string {
  return bible?.[bookIdx]?.chapters?.[chapter - 1]?.[verse - 1] ?? '';
}

/** Every verse of a passage, chapter by chapter, clipped to the chapter lengths. */
export function versesOf(bible: BibleBook[], p: Passage): VerseId[] {
  const list: VerseId[] = [];
  for (let c = p.chapter; c <= p.chapterEnd; c++) {
    const chapter = bible[p.bookIdx]?.chapters[c - 1];
    if (!chapter) continue;
    const from = c === p.chapter ? p.verseStart : 1;
    const to = c === p.chapterEnd ? Math.min(p.verseEnd, chapter.length) : chapter.length;
    for (let v = from; v <= to; v++) list.push({ bookIdx: p.bookIdx, chapter: c, verse: v });
  }
  return list;
}

export function isOldTestament(p: Passage): boolean {
  return p.bookIdx < 39;
}

/** A section title (perícope) of the Bible text, in verse codes (book+1)*1e6 + chapter*1e3 + verse. */
export interface Pericope {
  start: number;
  end: number;
  title: string;
}

export function verseCode(bookIdx: number, chapter: number, verse: number): number {
  return (bookIdx + 1) * 1_000_000 + chapter * 1000 + verse;
}

/** Parses data/pericopes_pt_BSB.tsv (header line, then start, end, title). */
export function parsePericopes(tsv: string): Pericope[] {
  const list: Pericope[] = [];
  for (const line of tsv.split('\n').slice(1)) {
    const cols = line.split('\t');
    if (cols.length < 3 || !/^\d{8}$/.test(cols[0]) || !/^\d{8}$/.test(cols[1])) continue;
    list.push({ start: Number(cols[0]), end: Number(cols[1]), title: cols[2].trim() });
  }
  return list;
}

export function pericopesFor(list: Pericope[], p: Passage): Pericope[] {
  const from = verseCode(p.bookIdx, p.chapter, p.verseStart);
  const to = verseCode(p.bookIdx, p.chapterEnd, p.verseEnd);
  return list.filter((x) => x.start <= to && x.end >= from);
}

export function pericopeRange(x: Pericope): Passage {
  return {
    bookIdx: Math.floor(x.start / 1_000_000) - 1,
    chapter: Math.floor(x.start / 1000) % 1000,
    verseStart: x.start % 1000,
    chapterEnd: Math.floor(x.end / 1000) % 1000,
    verseEnd: x.end % 1000,
  };
}

let pericopeList: Promise<Pericope[]> | null = null;

/** Loaded once; an unreachable file gives an empty list (the text tab still works). */
export function loadPericopes(): Promise<Pericope[]> {
  pericopeList ??= fetch('/data/pericopes_pt_BSB.tsv')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    })
    .then(parsePericopes)
    .catch(() => []);
  return pericopeList;
}
