import { loadGroups } from '@/lib/legacy';

/** One dictionary or topic entry (src/js/easton.js, dicts.js, topics.js). */
export interface DictEntry {
  name: string;
  text: string;
  html?: string;
}

interface Lookup {
  getEntries(bookIdx: number, chapter: number, verse: number): DictEntry[];
}
interface WordLookup {
  computeDefinitions(words: string[]): DictEntry[];
  forVerse?(bookIdx: number, chapter: number, verse: number): DictEntry[];
}

declare global {
  interface Window {
    TcrLookup?: Lookup;
    NaveLookup?: Lookup;
    TorreyLookup?: Lookup;
    SmithLookup?: WordLookup;
    EastonLookupPt?: WordLookup;
    PtDictLookup?: WordLookup;
    TskLookup?: { getEntries(bookIdx: number, chapter: number, verse: number): TskEntry[] };
    ExtraDicts?: { forVerse(id: string, bookIdx: number, chapter: number, verse: number): DictEntry[] };
  }
}

/** Loads data groups of src/js/dataloader.js (dictionaries, indexes); false when one failed. */
export async function loadData(ids: string[]): Promise<boolean> {
  await loadGroups(['dataLoader', 'lookups']);
  return window.DataLoader!.loadMany(ids);
}

/** Download size of the groups, in MB (0 once loaded). */
export function sizeOf(ids: string[]): number {
  const loader = window.DataLoader;
  if (!loader) return 0;
  return Math.round(ids.filter((id) => !loader.isLoaded(id)).reduce((sum, id) => sum + loader.sizeMb([id]), 0) * 10) / 10;
}

export interface TopicSource {
  group: string;
  lookup: 'TcrLookup' | 'NaveLookup' | 'TorreyLookup';
  title: string;
}

export const TOPIC_SOURCES: TopicSource[] = [
  { group: 'tcr', lookup: 'TcrLookup', title: 'Cadeia Temática de Thompson' },
  { group: 'nave', lookup: 'NaveLookup', title: 'Bíblia Temática de Nave' },
  { group: 'torrey', lookup: 'TorreyLookup', title: 'Manual Temático de Torrey' },
];

export interface Topic {
  entry: DictEntry;
  count: number;
}

/** The topics that include any verse of the list, most verses first. */
export function topicsFor(lookup: Lookup, verses: { bookIdx: number; chapter: number; verse: number }[]): Topic[] {
  const topics = new Map<string, Topic>();
  for (const item of verses) {
    for (const e of lookup.getEntries(item.bookIdx, item.chapter, item.verse)) {
      const t = topics.get(e.name);
      if (t) t.count++;
      else topics.set(e.name, { entry: e, count: 1 });
    }
  }
  return [...topics.values()].sort((a, b) => b.count - a.count);
}

export interface Dict {
  id: string;
  title: string;
  groups: string[];
  lang: 'pt' | 'en';
  /** Opens at once (Portuguese Easton) instead of waiting for «Consultar». */
  auto?: boolean;
  compute?: (words: string[]) => DictEntry[];
  verse?: (item: { bookIdx: number; chapter: number; verse: number }) => DictEntry[];
}

export const DICTS: Dict[] = [
  { id: 'easton_pt', title: 'Easton (português)', groups: ['easton_pt'], lang: 'pt', auto: true, compute: (w) => window.EastonLookupPt?.computeDefinitions(w) ?? [] },
  { id: 'smith', title: 'Smith (inglês)', groups: ['smith', 'kjv'], lang: 'en', verse: (i) => window.SmithLookup?.forVerse?.(i.bookIdx, i.chapter, i.verse) ?? [] },
  { id: 'cbc', title: 'Condensed Biblical Cyclopedia', groups: ['cbc', 'kjv'], lang: 'en' },
  { id: 'isbe', title: 'ISBE — enciclopédia', groups: ['isbe', 'kjv'], lang: 'en' },
  { id: 'webster1828', title: 'Webster 1828', groups: ['webster1828', 'kjv'], lang: 'en' },
  { id: 'webster1913', title: 'Webster 1913', groups: ['webster1913', 'kjv'], lang: 'en' },
  { id: 'ptdict', title: 'Dicionário da Língua Portuguesa', groups: ['ptdict'], lang: 'pt', compute: (w) => window.PtDictLookup?.computeDefinitions(w) ?? [] },
];

/** Entries of one dictionary for the first 60 verses of a passage (Portuguese ones from the words of the text). */
export function dictEntries(dict: Dict, verses: { bookIdx: number; chapter: number; verse: number }[], textOf: (v: { bookIdx: number; chapter: number; verse: number }) => string): DictEntry[] {
  const seen = new Set<string>();
  const out: DictEntry[] = [];
  const add = (e: DictEntry | undefined) => {
    if (e && !seen.has(e.name)) {
      seen.add(e.name);
      out.push(e);
    }
  };
  const head = verses.slice(0, 60);
  if (dict.compute) {
    dict.compute(head.flatMap((v) => textOf(v).split(/\s+/))).forEach(add);
  } else {
    for (const v of head) (dict.verse ? dict.verse(v) : window.ExtraDicts?.forVerse(dict.id, v.bookIdx, v.chapter, v.verse) ?? []).forEach(add);
  }
  return out;
}

/** The Adventist Bible Commentary document of one book (data/commentary/<id>.json). */
export interface CommentaryEntry {
  paragraphs?: string[];
  source_note?: string;
}
export interface CommentaryDoc {
  version: number;
  entries: Record<string, Record<string, CommentaryEntry[]>>;
}

const docs = new Map<string, Promise<CommentaryDoc>>();

export function commentaryDoc(id: string): Promise<CommentaryDoc> {
  let doc = docs.get(id);
  if (!doc) {
    doc = fetch(`/data/commentary/${encodeURIComponent(id)}.json`, { cache: 'no-cache' })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<CommentaryDoc>;
      })
      .then((data) => {
        if (data.version !== 1 || !data.entries) throw new Error('dados inválidos');
        return data;
      })
      .catch((error) => {
        docs.delete(id);
        throw error;
      });
    docs.set(id, doc);
  }
  return doc;
}

/** A cross-reference of the TSK: ref = [book, chapter, verseStart, verseEnd]. */
export interface TskEntry {
  ref: [number, number, number, number];
  name: string;
  text: string;
}

export interface TskSummary {
  /** Every target once, in first-seen order. */
  all: TskEntry[];
  /** Targets cited from more than one verse of the passage, most cited first. */
  strong: { entry: TskEntry; count: number }[];
}

/** Which TSK targets are shared by several verses of the passage. */
export function summariseTsk(lists: TskEntry[][]): TskSummary {
  const found = new Map<string, { entry: TskEntry; count: number }>();
  for (const list of lists) {
    for (const entry of list) {
      const key = entry.ref.join('.');
      const hit = found.get(key);
      if (hit) hit.count++;
      else found.set(key, { entry, count: 1 });
    }
  }
  const all = [...found.values()];
  return { all: all.map((x) => x.entry), strong: all.filter((x) => x.count > 1).sort((a, b) => b.count - a.count) };
}
