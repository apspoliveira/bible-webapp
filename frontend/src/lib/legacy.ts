// Bridge to the existing data files and logic modules. They are classic
// scripts that define window globals (window.BIBLE_PT, window.TSK_REFS,
// window.DailyCrossrefsData, ...). Loading them as-is keeps one source of
// truth: the same modules are used by the legacy pages and covered by tests.

// Same storage format as the legacy page (daily-crossrefs.js): progress is shared.
export const TSK_STORAGE_KEY = 'bibleCrossrefsMarathon.v1';

export interface BibleBook {
  id?: number;
  abbrev: string;
  name: string;
  chapters: string[][];
}

export type TskTarget = [number, number, number, number];

export interface TskRecord {
  key: string;
  bookIdx: number;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  targets: string[];
  searchText: string;
}

export interface HighlightStyle {
  color: string;
  backgroundColor: string;
}

export interface HighlightRecord {
  bookIdx: number;
  chapter: number;
  verse: number;
  reference: string;
  text: string;
  coloredWords: number;
  divineTerms: string[];
  score: number;
  rank: number;
}

export interface CommentaryRecord {
  bookId: string;
  bookIdx: number;
  chapter: number;
  verse: number;
  words: number;
  comments: number;
  reference: string;
  rank: number;
}

declare global {
  interface Window {
    __BIBLIA_SHELL__?: boolean;
    BIBLE_PT?: BibleBook[];
    TSK_REFS?: TskTarget[][][][];
    COMMENTARY_BOOK_IDS?: string[];
    TCR_TOPICS?: [string, string][];
    TCR_VERSES?: Record<string, number[]>;
    NAVE_TOPICS?: [string, string][];
    TORREY_TOPICS?: [string, string][];
    EASTON_DICTIONARY?: Record<string, { name: string; text: string }>;
    EASTON_DICTIONARY_PT?: Record<string, { name: string; text: string }>;
    SMITH_DICTIONARY?: Record<string, { name: string; text: string }>;
    ISBE_DICTIONARY?: Record<string, { name: string; text: string }>;
    VerseList?: { generate(input: string, books: BibleBook[]): string };
    BibleRefs?: { linkify(text: string): string };
    CommentaryReferences?: { linkifyContext(text: string, bookIdx: number, chapter: number): string };
    BibleMemoList?: {
      count(): number;
      has(key: string): boolean;
      remove(key: string): void;
      makeKey(bookIdx: number, chapter: number, verseStart: number, verseEnd?: number): string;
      toggle(item: Record<string, unknown>): { saved: boolean };
      addMany(items: Record<string, unknown>[]): { addedCount: number; total: number };
      practiceUrl(bookIdx: number, chapter: number, verseStart?: number): string;
    };
    BibleHighlight?: { computeSpans(words: string[]): (HighlightStyle | null)[] };
    DailyCrossrefsData?: {
      buildRecords(books: BibleBook[], refs: TskTarget[][][][]): { records: TskRecord[]; totalLinks: number };
      filterRecords(records: TskRecord[], bookIdx: string, chapter: string, query: string): TskRecord[];
    };
    HighlightRankingData?: {
      buildRecords(
        books: BibleBook[],
        highlighter: NonNullable<Window['BibleHighlight']>,
      ): { records: HighlightRecord[]; totalColoredWords: number; totalDivineOccurrences: number; totalScore: number };
      filterRecords(records: HighlightRecord[], bookIdx: string, chapter: string, query: string): HighlightRecord[];
    };
    CommentaryRankingData?: {
      prepare(stats: unknown, bible: BibleBook[], bookIds: string[]): CommentaryRecord[];
      filter(rows: CommentaryRecord[], bookId: string, chapter: string, query: string): CommentaryRecord[];
    };
  }
}

/** Script groups, in load order; a group is ready when its global exists. */
const GROUPS = {
  bible: { src: ['/data/bible_pt.js'], global: 'BIBLE_PT' },
  tsk: { src: ['/data/tsk_refs.js'], global: 'TSK_REFS' },
  crossrefsUtils: { src: ['/src/js/crossrefs-utils.js'], global: 'CrossrefsUtils' },
  hebrewRefs: { src: ['/data/bdb_refs.js'], global: 'BDB_VERSE_STRONGS' },
  greekRefs: { src: ['/data/thayer_refs.js'], global: 'THAYER_VERSE_STRONGS' },
  lxxRefs: { src: ['/data/lxx_refs.js'], global: 'LXX_VERSE_STRONGS' },
  verseList: { src: ['/src/js/verse-list.js'], global: 'VerseList' },
  commentaryRefs: { src: ['/src/js/commentary-references.js'], global: 'CommentaryReferences' },
  refs: { src: ['/src/js/refs.js'], global: 'BibleRefs' },
  memoList: { src: ['/src/js/memoList.js'], global: 'BibleMemoList' },
  thompson: { src: ['/data/tcr_refs.js'], global: 'TCR_TOPICS' },
  nave: { src: ['/data/nave_refs.js'], global: 'NAVE_TOPICS' },
  torrey: { src: ['/data/torrey_refs.js'], global: 'TORREY_TOPICS' },
  easton: { src: ['/data/easton.js'], global: 'EASTON_DICTIONARY' },
  eastonPt: { src: ['/data/easton_pt.js'], global: 'EASTON_DICTIONARY_PT' },
  smith: { src: ['/data/smith.js'], global: 'SMITH_DICTIONARY' },
  isbe: { src: ['/data/isbe.js'], global: 'ISBE_DICTIONARY' },
  commentaryBooks: { src: ['/src/js/commentary-books.js'], global: 'COMMENTARY_BOOK_IDS' },
  highlight: { src: ['/data/highlight_words.js', '/src/js/highlight.js'], global: 'BibleHighlight' },
  dailyCrossrefsData: { src: ['/src/js/daily-crossrefs-data.js'], global: 'DailyCrossrefsData' },
  highlightRankingData: { src: ['/src/js/highlight-ranking-data.js'], global: 'HighlightRankingData' },
  commentaryRankingData: { src: ['/src/js/commentary-ranking-data.js'], global: 'CommentaryRankingData' },
} as const;

export type ScriptGroup = keyof typeof GROUPS;

const scripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  let pending = scripts.get(src);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = false; // keep order inside a group (e.g. words before highlight.js)
      el.onload = () => resolve();
      el.onerror = () => {
        scripts.delete(src);
        el.remove();
        reject(new Error(`Não foi possível carregar ${src}. Confirme que o servidor local (start_server.bat) está a correr.`));
      };
      document.head.appendChild(el);
    });
    scripts.set(src, pending);
  }
  return pending;
}

export async function loadGroups(groups: ScriptGroup[]): Promise<void> {
  for (const id of groups) {
    const group = GROUPS[id];
    if ((window as unknown as Record<string, unknown>)[group.global]) continue;
    for (const src of group.src) await loadScript(src);
    if (!(window as unknown as Record<string, unknown>)[group.global]) {
      throw new Error(`O ficheiro ${group.src.at(-1)} carregou, mas não definiu os dados esperados.`);
    }
  }
}

/** Yields to the browser so a "loading" state can paint before heavy work. */
export function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}
