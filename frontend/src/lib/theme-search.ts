// One search over every collection of themes (Thompson, Nave, Torrey, the dictionaries and the library).
import { loadGroups } from '@/lib/legacy';
import { EASTON, EASTON_PT, ISBE, LIBRARY_OPTIONS, NAVE, SMITH, TORREY, type ThemeRow, type ThemeSection, type ThemeSource } from '@/lib/theme-sources';
import { loadThompsonPt, thompsonPtPairs, topicInfo, topicNames } from '@/lib/thompson-chain';
import { normalize } from '@/lib/utils';

const thompsonSections = (id: string): ThemeSection[] => topicInfo(Number(id)).sections.map((s) => ({ name: s.name, depth: s.depth, refs: s.refs }));
export const THOMPSON: ThemeSource = {
  id: 'thompson',
  label: 'Cadeia Thompson',
  description: 'Os tópicos da Thompson Chain-Reference.',
  noun: ['tema', 'temas'],
  load: async () => {
    await Promise.all([loadGroups(['bible', 'refs', 'thompson']), loadThompsonPt()]);
  },
  // The English name stays searchable (it is shown as the second line).
  rows: () => topicNames().map((t) => ({ id: String(t.id), name: t.name, hint: t.name === t.en ? undefined : t.en })),
  sections: thompsonSections,
  refs: (id) => topicInfo(Number(id)).refs,
};

export interface Category {
  id: 'thompson' | 'nave' | 'dicionarios' | 'biblioteca';
  label: string;
  description: string;
  sources: ThemeSource[];
  /** Whether a theme may open into sub-themes. */
  sections: boolean;
}

export const CATEGORIES: Category[] = [
  { id: 'thompson', label: 'Thompson', description: 'Tópicos da Thompson Chain-Reference, com subtemas.', sources: [THOMPSON], sections: true },
  { id: 'nave', label: 'Nave e Torrey', description: "Nave's Topical Bible e Torrey's New Topical Textbook (em inglês).", sources: [NAVE, TORREY], sections: true },
  { id: 'dicionarios', label: 'Dicionários', description: 'Entradas do Easton (também em português) e do Smith; os versículos são os que o texto cita.', sources: [EASTON_PT, EASTON, SMITH], sections: false },
  { id: 'biblioteca', label: 'Biblioteca', description: 'Temas-chave encontrados nos livros, revistas, vídeos e redes sociais da biblioteca.', sources: LIBRARY_OPTIONS, sections: true },
];
export const SOURCE_BY_ID = new Map([...CATEGORIES.flatMap((c) => c.sources), ISBE].map((s) => [s.id, s]));
export { ISBE };

export interface Entry extends ThemeRow {
  source: ThemeSource;
  /** name and hint, without accents, for searching */
  text: string;
}

const rowsCache = new Map<string, Entry[]>();
export async function loadEntries(source: ThemeSource): Promise<Entry[]> {
  let entries = rowsCache.get(source.id);
  if (!entries) {
    await source.load();
    // Thompson's translations also serve to search the English collections in Portuguese.
    await loadThompsonPt();
    entries = source.rows().map((r) => ({ ...r, source, text: ` ${normalize(r.name)} ${normalize(r.hint ?? '')} `.replace(/[^\p{L}\p{N}]+/gu, ' ') }));
    rowsCache.set(source.id, entries);
  }
  return entries;
}

const clean = (s: string) => normalize(s.replace(/\([^)]*\)?/g, ' ')).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
let synonymIndex: Map<string, Set<string>> | null = null;
/** «fé» also looks for «faith»: the word as typed plus what it translates to and from. */
export function searchTerms(query: string): string[] {
  const q = clean(query);
  if (!q) return [];
  if (!synonymIndex) {
    const pairs = thompsonPtPairs();
    if (pairs.length) {
      synonymIndex = new Map();
      const add = (a: string, b: string) => {
        let set = synonymIndex!.get(a);
        if (!set) synonymIndex!.set(a, (set = new Set()));
        set.add(b);
      };
      for (const [en, pt] of pairs) {
        const a = clean(en);
        const b = clean(pt);
        // only short headings are real equivalents of each other
        if (!a || !b || a === b || a.split(' ').length > 2 || b.split(' ').length > 2) continue;
        add(a, b);
        add(b, a);
      }
    }
  }
  return [q, ...[...(synonymIndex?.get(q) ?? [])].slice(0, 6)];
}

/** 0 the whole name, 1 the name starts with it, 2 one of its words does, 3 inside a word; null no match. Short words match only whole. */
export function matchRank(entry: Entry, terms: string[]): number | null {
  let best: number | null = null;
  const name = entry.text.trim();
  terms.forEach((term, i) => {
    let rank: number | null = null;
    const whole = entry.text.includes(` ${term} `);
    if (name === term) rank = 0;
    else if (whole && name.startsWith(`${term} `)) rank = 1;
    else if (whole) rank = 2;
    else if (term.length > 3 && entry.text.includes(` ${term}`)) rank = 2.5;
    else if (term.length > 4 && entry.text.includes(term)) rank = 3;
    if (rank !== null) {
      rank += i ? 0.2 : 0; // what was typed comes before its translations
      if (best === null || rank < best) best = rank;
    }
  });
  return best;
}
