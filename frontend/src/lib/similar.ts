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
  /** official Adventist sources, and works of the library, that cite both verses close to each other */
  sources?: number;
  works?: number;
}

/** {"b.c.v": [Adventist sources, works]} that cite each verse close to one verse. */
export type Near = Record<string, [number, number]>;

/** null when the server cannot say: then nothing is shown, rather than verses nobody vouches for. */
export async function fetchNear(ref: [number, number, number]): Promise<Near | null> {
  try {
    const response = await fetch(`/near-verses?ref=${ref.join('.')}`);
    return response.ok ? (((await response.json()) as { refs?: Near }).refs ?? null) : null;
  } catch {
    return null;
  }
}

/** What each thing weighs in the order. */
export const WEIGHT = { words: 0.5, sources: 0.25, works: 0.25 };

/**
 * Words that only measure («a multidão das tuas misericórdias») or only say when («para sempre», «nunca»): what counts is
 * what is measured or what happens, so they are not a likeness. Hebrew: rov, rab, rabah, hamon, mispar, meod, me'at, gadol, godel. Greek: plethos, polys, pleion, perisseia, perisseuo,
 * tosoutos, arithmos, megas, megethos.
 */
const MEASURE_CODES = new Set(['H7230', 'H7227', 'H7235', 'H1995', 'H4557', 'H3966', 'H4592', 'G4128', 'G4183', 'G4119', 'G4050', 'G4052', 'G5118', 'G706', 'H1419', 'H1433', 'G3173', 'G3174']);
const MEASURE_WORDS = new Set(['sempre', 'nunca', 'jamais', 'eternamente', 'continuamente', 'ainda', 'agora', 'entao', 'hoje', 'multidao', 'abundancia', 'grandeza', 'quantidade', 'numero', 'plenitude', 'medida', 'muito', 'muita', 'pouco', 'pouca', 'tanto', 'tanta', 'grande', 'grandemente']);
const plain = (word: string) => singular(word.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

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

/** What a shared word is worth: rare words say far more than «Deus», so the rarity is squared. */
const worth = (all: number, uses: number) => Math.log(all / Math.max(1, uses)) ** 2 / 5;

/** Where to look: one book, a testament, or (undefined) the whole Bible. */
export type Only = number | 'ot' | 'nt';
const inScope = (only: Only | undefined, book: number) => only === undefined || (only === 'ot' ? book < 39 : only === 'nt' ? book >= 39 : only === book);

/** The verses that share most Strong's words with this one (rare words weigh more, long verses are not favoured): `max` of them, best first. */
export function similarByStrong(table: StrongTable, book: number, chapter: number, verse: number, stop: (code: string) => boolean, max = 40, only?: Only): Similar[] {
  if (!table) return [];
  const mine = new Set(codesOf(table, book, chapter - 1, verse - 1, stop));
  if (mine.size === 0) return [];
  const needed = Math.min(2, mine.size);
  const df = documentFrequency(table, stop);
  const total = [...df.values()].length ? Math.max(...df.values()) * 4 : 1;
  const out: Similar[] = [];
  table.forEach((bk, b) =>
    inScope(only, b) && bk?.forEach((ch, c) =>
      ch?.forEach((_, v) => {
        if (b === book && c === chapter - 1 && v === verse - 1) return;
        const codes = codesOf(table, b, c, v, stop);
        const shared = codes.filter((code) => mine.has(code));
        if (shared.length < needed) return;
        const weight = shared.reduce((t, code) => t + worth(total, df.get(code) ?? 1), 0);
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

/** Plural and singular as one word: «misericórdias» = «misericórdia», «transgressões» = «transgressão». */
const singular = (word: string) => word.replace(/oes$|aes$/, 'ao').replace(/([aeiou])s$/, '$1');

interface Vocabulary {
  /** in how many verses each word appears */
  uses: Map<string, number>;
  verses: number;
}
const vocabularies = new WeakMap<BibleBook[], Vocabulary>();
const wordsOf = (lex: Lexical, text: string) => new Set(Object.keys(lex.buildSourceWordSet([text])).map(singular).filter((word) => !MEASURE_WORDS.has(plain(word))));

function vocabulary(books: BibleBook[], lex: Lexical): Vocabulary {
  let found = vocabularies.get(books);
  if (found) return found;
  found = { uses: new Map(), verses: 0 };
  for (const book of books)
    for (const chapter of book.chapters)
      for (const text of chapter) {
        found.verses += 1;
        for (const word of wordsOf(lex, text)) found.uses.set(word, (found.uses.get(word) ?? 0) + 1);
      }
  vocabularies.set(books, found);
  return found;
}

/** A word this worth or more counts as important: several of them together are a much stronger likeness. */
const IMPORTANT = 2;

/** What the order looks at: everything together (WEIGHT), or only one of the three. */
export type By = 'all' | keyof typeof WEIGHT;

/**
 * Every verse that can be called close to this one (the cross references are not used), each with its likeness of words:
 * Strong's words in common, the same words in the translation (rare ones weigh more), synonyms, and a boost when several
 * important words coincide. With `near`, also the verses that sources or works cite close to this one, and both counts.
 */
export function likeVerses(books: BibleBook[], table: StrongTable, lex: Lexical, book: number, chapter: number, verse: number, only?: Only, near?: Near): Similar[] {
  const mineText = books[book]?.chapters[chapter - 1]?.[verse - 1] ?? '';
  const words = lex.buildSourceWordSet([mineText]);
  const mine = wordsOf(lex, mineText);
  const { uses, verses } = vocabulary(books, lex);
  const candidates = similarByStrong(table, book, chapter, verse, (code) => lex.isStrongStopWord(code) || MEASURE_CODES.has(code), near ? 40000 : 400, only);
  if (near) {
    const have = new Set(candidates.map((s) => s.ref.join('.')));
    for (const key of Object.keys(near)) {
      const ref = key.split('.').map(Number) as [number, number, number];
      if (!have.has(key) && inScope(only, ref[0])) candidates.push({ ref, strong: [], synonyms: [], score: 0 });
    }
  }
  const textOf = (r: Similar['ref']) => books[r[0]]?.chapters[r[1] - 1]?.[r[2] - 1] ?? '';
  return candidates
    .filter((s) => textOf(s.ref).length > 0 && s.ref.join('.') !== `${book}.${chapter}.${verse}`)
    .map((s) => {
      const text = textOf(s.ref);
      const synonyms = lex
        .findSynonymMatches(words, text)
        .pairs.map((p) => [p.source, p.target] as [string, string])
        .filter(([a, b]) => singular(a) !== singular(b) && !MEASURE_WORDS.has(plain(a)) && !MEASURE_WORDS.has(plain(b)));
      const theirs = wordsOf(lex, text);
      const same = [...theirs].filter((w) => mine.has(w)).map((w) => worth(verses, uses.get(w) ?? 1));
      const sameScore = same.reduce((t, w) => t + w, 0) / Math.sqrt(Math.max(1, theirs.size));
      const important = same.filter((w) => w >= IMPORTANT).length;
      const score = (s.score + sameScore + synonyms.length * 0.4) * (1 + 0.2 * Math.max(0, important - 1));
      const [sources, works] = near?.[s.ref.join('.')] ?? [0, 0];
      return near ? { ...s, synonyms, score, sources, works } : { ...s, synonyms, score };
    });
}

/**
 * The `max` best of likeVerses. «all» weighs the three (WEIGHT), and only among verses that an official Adventist source
 * cites close by (likeness of words alone cannot tell an opposite conclusion apart). The others look at one thing only:
 * likeness of words, the number of sources or the number of works (ties: the closer in words first).
 */
export function rankSimilar(found: Similar[], by: By, max: number): Similar[] {
  const best = (list: Similar[]) => list.sort((a, b) => b.score - a.score).slice(0, max);
  if (by === 'words') return best(found.filter((s) => s.score > 0));
  if (by !== 'all')
    return found
      .filter((s) => s[by])
      .sort((a, b) => b[by]! - a[by]! || b.score - a.score)
      .slice(0, max);
  const counted = found.filter((s) => s.sources);
  const mostWords = Math.max(1e-9, ...counted.map((s) => s.score));
  // counts on a logarithmic scale: from 1 to 2 sources says more than from 101 to 102
  const share = (n: number, most: number) => Math.log(1 + n) / Math.log(1 + Math.max(1, most));
  const mostSources = Math.max(...counted.map((s) => s.sources!), 1);
  const mostWorks = Math.max(...counted.map((s) => s.works!), 1);
  return best(counted.map((s) => ({ ...s, score: (WEIGHT.words * s.score) / mostWords + WEIGHT.sources * share(s.sources!, mostSources) + WEIGHT.works * share(s.works!, mostWorks) })));
}

/**
 * Verses that share the Strong's codes of this one's nouns and verbs, and nothing else counts (no translation words,
 * synonyms, sources or works). A verse with a single noun or verb needs only that one. Words that only measure are out.
 */
export function likeByNounsAndVerbs(table: StrongTable, nounsAndVerbs: Set<string>, isStop: (code: string) => boolean, book: number, chapter: number, verse: number, max = 100, only?: Only): Similar[] {
  return similarByStrong(table, book, chapter, verse, (code) => !nounsAndVerbs.has(code) || isStop(code) || MEASURE_CODES.has(code), max, only);
}

/** The `max` verses closest to this one: with `near`, the global order; without it, by words alone. */
export function similarVerses(books: BibleBook[], table: StrongTable, lex: Lexical, book: number, chapter: number, verse: number, max = 5, only?: Only, near?: Near): Similar[] {
  return rankSimilar(likeVerses(books, table, lex, book, chapter, verse, only, near), near ? 'all' : 'words', max);
}

/** A topical index: the topics of each verse ("b.c.v" → topic ids) and their names. */
export interface TopicIndex {
  topics: [name: string, text: string][];
  verses: Record<string, number[]>;
}

export interface Idea extends Similar {
  /** topics shared with the verse, the most specific first */
  themes: string[];
  /** 1 = the closest in meaning; undefined = not among the closest */
  meaning?: number;
}

/** A topic listing more verses than this («God», «Jesus, The Christ») says nothing about the idea of any of them. */
const BROAD = 800;
/** At most this many from the studied verse's own chapter, so that the list is not only that chapter. */
const SAME_CHAPTER = 3;

const sizes = new WeakMap<TopicIndex, Map<number, number>>();
function topicSizes(index: TopicIndex) {
  let found = sizes.get(index);
  if (found) return found;
  found = new Map();
  for (const ids of Object.values(index.verses)) for (const id of new Set(ids)) found.set(id, (found.get(id) ?? 0) + 1);
  sizes.set(index, found);
  return found;
}

/**
 * «Mesma ideia»: verses on which at least two of these agree — a specific topic in common (topical indexes), closeness of
 * meaning (`meaning`: lists of "b.c.v", closest first, one per Bible) and being cited together by Adventist sources.
 */
export function likeByIdea(indexes: TopicIndex[], meaning: string[][], near: Near | undefined, book: number, chapter: number, verse: number, max = 100, only?: Only): Idea[] {
  const self = `${book}.${chapter}.${verse}`;

  const theme = new Map<string, { score: number; names: [string, number][] }>();
  for (const index of indexes) {
    const size = topicSizes(index);
    const mine = new Map<number, number>();
    for (const id of index.verses[self] ?? []) {
      const n = size.get(id) ?? 1;
      if (n <= BROAD) mine.set(id, Math.log(Object.keys(index.verses).length / n + 1));
    }
    if (mine.size === 0) continue;
    for (const [key, ids] of Object.entries(index.verses))
      for (const id of new Set(ids)) {
        const value = mine.get(id);
        if (value === undefined) continue;
        const found = theme.get(key) ?? { score: 0, names: [] };
        found.score += value;
        found.names.push([index.topics[id][0], value]);
        theme.set(key, found);
      }
  }

  const sense = new Map<string, number>();
  for (const list of meaning) list.forEach((key, i) => sense.set(key, (sense.get(key) ?? 0) + (1 - i / list.length) / meaning.length));

  const keys = new Set([...theme.keys(), ...sense.keys(), ...Object.keys(near ?? {})]);
  keys.delete(self);
  const mostTheme = Math.max(1e-9, ...[...theme].filter(([key]) => key !== self).map(([, t]) => t.score));
  const mostSources = Math.max(1, ...Object.values(near ?? {}).map(([sources]) => sources));
  const byMeaning = [...sense.keys()].filter((key) => key !== self).sort((a, b) => sense.get(b)! - sense.get(a)!);
  const place = new Map(byMeaning.map((key, i) => [key, i + 1]));

  const out: Idea[] = [];
  for (const key of keys) {
    const ref = key.split('.').map(Number) as [number, number, number];
    if (!inScope(only, ref[0])) continue;
    const t = theme.get(key);
    const m = sense.get(key);
    const [sources, works] = near?.[key] ?? [0, 0];
    if ([t, m, sources || undefined].filter((x) => x !== undefined).length < 2) continue;
    const score = (t?.score ?? 0) / mostTheme + (m ?? 0) + Math.log(1 + sources) / Math.log(1 + mostSources);
    const themes = [...new Set((t?.names ?? []).sort((a, b) => b[1] - a[1]).map(([name]) => name))];
    out.push({ ref, strong: [], synonyms: [], score, themes, meaning: place.get(key), sources: near ? sources : undefined, works: near ? works : undefined });
  }

  let sameChapter = 0;
  return out
    .sort((a, b) => b.score - a.score)
    .filter((s) => s.ref[0] !== book || s.ref[1] !== chapter || ++sameChapter <= SAME_CHAPTER)
    .slice(0, max);
}

/** The verses closest in meaning to one, in each Bible (server's verse vectors). A Bible that fails is left out. */
export async function fetchMeaning(ref: [number, number, number], only?: Only): Promise<string[][]> {
  const limit = typeof only === 'number' ? `&book=${only}` : '';
  const lists = await Promise.all(
    ['pt', 'kjv'].map(async (lang) => {
      try {
        const response = await fetch(`/similar-verses?ref=${ref.join('.')}&lang=${lang}&n=100${limit}`);
        return response.ok ? ((await response.json()) as { verses: { ref: string }[] }).verses.map((v) => v.ref) : [];
      } catch {
        return [];
      }
    }),
  );
  return lists.filter((l) => l.length > 0);
}
