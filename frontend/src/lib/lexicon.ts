import { loadGroups } from '@/lib/legacy';

/** One word of the original text with its lexicon entry (src/js/bdb.js and thayer.js). */
export interface LexiconEntry {
  name: string;
  strong: string;
  text: string;
}

declare global {
  interface Window {
    BdbLookup?: { getEntries(bookIdx: number, chapter: number, verse: number): LexiconEntry[] };
    ThayerLookup?: { getEntries(bookIdx: number, chapter: number, verse: number): LexiconEntry[] };
    StrongConcordance?: { renderOccurrences(strong: string, bookIdx: number, chapter: number, verse: number): string };
    THAYER_LEXICON?: Record<string, string>;
    BdbTranslate?: { getCached(key: string): string | null };
    LocalTranslation?: { translateText(text: string, signal?: AbortSignal): Promise<string> };
  }
}

/** Loads the lexicons a testament needs: the Old Testament also uses the Septuagint (Greek words of the old translation). */
export async function loadLexicons(oldTestament: boolean): Promise<void> {
  await loadGroups(oldTestament ? ['hebrew', 'greek', 'lxxRefs', 'lexiconCode'] : ['greek', 'lexiconCode']);
}

export function lexiconEntries(bookIdx: number, chapter: number, verse: number): LexiconEntry[] {
  const lookup = bookIdx < 39 ? window.BdbLookup : window.ThayerLookup;
  return lookup?.getEntries(bookIdx, chapter, verse) ?? [];
}

type Tags = (string[] | undefined)[][][];

/** In how many verses each Strong's number occurs (Hebrew and Greek together). */
let frequency: Record<string, number> | null = null;
let frequencySig = '';
export function strongFrequency(): Record<string, number> {
  const sources = [window.BDB_VERSE_STRONGS, window.THAYER_VERSE_STRONGS] as (Tags | undefined)[];
  const sig = sources.map((s) => (s ? 1 : 0)).join(':');
  if (frequency && sig === frequencySig) return frequency;
  const freq: Record<string, number> = Object.create(null);
  for (const root of sources) {
    for (const book of root ?? []) {
      for (const chapter of book ?? []) {
        for (const tags of chapter ?? []) {
          for (const s of new Set(tags ?? [])) freq[s] = (freq[s] ?? 0) + 1;
        }
      }
    }
  }
  frequency = freq;
  frequencySig = sig;
  return freq;
}

/** The Greek words the Septuagint uses at a verse of the Old Testament, with their Thayer text. */
export function lxxEntries(bookIdx: number, chapter: number, verse: number): { strong: string; text: string }[] {
  const tags = (window.LXX_VERSE_STRONGS as Tags | undefined)?.[bookIdx]?.[chapter - 1]?.[verse - 1] ?? [];
  const lexicon = window.THAYER_LEXICON ?? {};
  return [...new Set(tags)].filter((s) => !!lexicon[s]).map((s) => ({ strong: s, text: lexicon[s] }));
}
