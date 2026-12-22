type BibleBook = { name: string; chapters: string[][] };

/** Verse → Strong's codes, as the lexicon files give them: table[book][chapter - 1][verse - 1]. */
export type StrongTable = string[][][][] | undefined;
export interface Similar {
  ref: [number, number, number];
  /** Strong's codes shared with the verse */
  strong: string[];
  /** words of the two verses that are synonyms: [this verse, the other] */
  synonyms: [string, string][];
  score: number;
}

const dfCache = new WeakMap<object, Map<string, number>>();
const codesOf = (table: NonNullable<StrongTable>, b: number, c: number, v: number, stop: (code: string) => boolean) => [...new Set((table[b]?.[c]?.[v] ?? []).filter((code) => code && !stop(code)))];

/** How many verses use each code: rare codes say more about a verse than «God» does. */
function documentFrequency(table: NonNullable<StrongTable>, stop: (code: string) => boolean) {
  let df = dfCache.get(table);
  if (df) return df;
  df = new Map();
  table.forEach((book, b) => book?.forEach((chapter, c) => chapter?.forEach((_, v) => codesOf(table, b, c, v, stop).forEach((code) => df!.set(code, (df!.get(code) ?? 0) + 1)))));
  dfCache.set(table, df);
  return df;
}

/** The verses that share most Strong's words with this one (rare words weigh more, long verses are not favoured): `max` of them, best first. */
export function similarByStrong(table: StrongTable, book: number, chapter: number, verse: number, stop: (code: string) => boolean, max = 40, only?: number): Similar[] {
  if (!table) return [];
  const mine = new Set(codesOf(table, book, chapter - 1, verse - 1, stop));
  if (mine.size === 0) return [];
  const df = documentFrequency(table, stop);
  const total = [...df.values()].length ? Math.max(...df.values()) * 4 : 1;
  const out: Similar[] = [];
  table.forEach((bk, b) =>
    (only === undefined || only === b) && bk?.forEach((ch, c) =>
      ch?.forEach((_, v) => {
        if (b === book && c === chapter - 1 && v === verse - 1) return;
        const codes = codesOf(table, b, c, v, stop);
        const shared = codes.filter((code) => mine.has(code));
        if (shared.length < 2) return;
        const weight = shared.reduce((t, code) => t + Math.log(total / (df.get(code) ?? 1)), 0);
        out.push({ ref: [b, c + 1, v + 1], strong: shared, synonyms: [], score: weight / Math.sqrt(codes.length) });
      }),
    ),
  );
  return out.sort((a, b) => b.score - a.score).slice(0, max);
}

export interface Lexical {
  buildSourceWordSet(texts: string[]): Record<string, true>;
  findSynonymMatches(words: Record<string, true>, text: string): { count: number; pairs: { source: string; target: string }[] };
  isStrongStopWord(code: string): boolean;
}

/** The `max` verses closest to this one by Strong's words in common and by synonyms in common (the cross references are not used). */
export function similarVerses(books: BibleBook[], table: StrongTable, lex: Lexical, book: number, chapter: number, verse: number, max = 5, only?: number): Similar[] {
  const mineText = books[book]?.chapters[chapter - 1]?.[verse - 1] ?? '';
  const words = lex.buildSourceWordSet([mineText]);
  return similarByStrong(table, book, chapter, verse, lex.isStrongStopWord, Math.max(60, max * 2), only)
    .map((s) => {
      const text = books[s.ref[0]]?.chapters[s.ref[1] - 1]?.[s.ref[2] - 1] ?? '';
      const found = lex.findSynonymMatches(words, text);
      const synonyms = found.pairs.map((p) => [p.source, p.target] as [string, string]);
      return { ...s, synonyms, score: s.score + synonyms.length * 1.5 };
    })
    .filter((s) => (books[s.ref[0]]?.chapters[s.ref[1] - 1]?.[s.ref[2] - 1] ?? '').length > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}
