// TSK cross-reference exploration, ported from src/js/crossrefs.js. The
// lexical helpers (synonyms, Strong's, word density) are reused from
// src/js/crossrefs-utils.js, the same module the legacy page uses.
import type { BibleBook, TskTarget } from '@/lib/legacy';

/** Verse density of coloured words (from src/js/crossrefs-utils.js). */
export interface ColorDensity {
  contentWordCount: number;
  scorePerWord: number;
  coloredWordsPerWord: number;
  divineTermsPerWord: number;
}
export interface SynonymPair {
  source: string;
  target: string;
}
interface LexicalMetrics {
  synonymMatchCount: number;
  synonymPairs: SynonymPair[];
  synonymPerWord: number;
  strongMatchCount: number;
  strongPerWord: number;
}
type StrongSource = Record<string, unknown> | undefined;
interface StrongSources {
  hebrew: StrongSource;
  greek: StrongSource;
  lxx: StrongSource;
}
interface RankingRecord {
  bookIdx: number;
  chapter: number;
  verse: number;
}
/** The helpers the older page already uses; the app reuses them through `window.CrossrefsUtils`. */
export interface CrossrefsUtilsApi {
  normalizeWeights(weights: unknown): Weights;
  buildSourceWordSet(texts: unknown[]): Record<string, true>;
  buildSourceStrongSet(nodes: StartNode[], sources: StrongSources): Record<string, true>;
  computeVerseDensity(record: RankingRecord, weights: Weights): ColorDensity;
  compareColorDensity(a: ColorDensity, b: ColorDensity, as: number, bs: number, ast: number, bst: number, weights: Weights): number;
  computeTargetLexicalMetrics(
    sourceWords: Record<string, true>, sourceStrongs: Record<string, true>,
    book: number, chapter: number, verseStart: number, verseEnd: number,
    books: BibleBook[], sources: StrongSources, weights: Weights,
  ): LexicalMetrics;
  computeRelevanceScore(item: CrossRef, weights: Weights): number;
  effectiveColoredScore(density: ColorDensity, synonymPerWord: number, strongPerWord: number, weights: Weights): number;
  expandPassagesToNodes(passages: unknown[], books: BibleBook[]): StartNode[];
  parseMultiplePassages(text: string, books: BibleBook[]): unknown[] | null;
}
declare global {
  interface Window {
    CrossrefsUtils?: CrossrefsUtilsApi;
    BDB_VERSE_STRONGS?: StrongSource;
    THAYER_VERSE_STRONGS?: StrongSource;
    LXX_VERSE_STRONGS?: StrongSource;
  }
}

export interface Weights {
  coloredWord: number;
  divineTerm: number;
  synonym: number;
  strong: number;
  incoming: number;
}
export type Strategy = 'breadth' | 'depth';
export type Scope = 'all' | 'same' | 'other' | 'selected';
export type Priority = 'source' | 'connected' | 'sparse' | 'colored';
export type Sort = 'relevance' | 'closest' | 'incoming' | 'outgoing' | 'colored' | 'canonical';

export interface StartNode {
  bookIdx: number;
  chapter: number;
  verse: number;
}
export interface Start {
  reference: string;
  nodes: StartNode[];
}
export interface Options {
  depth: number;
  totalLimit: number;
  perVerseLimit: number;
  strategy: Strategy;
  testament: 'both' | 'old' | 'new';
  scope: Scope;
  scopeBooks: Set<number>;
  priority: Priority;
  sort: Sort;
  includeRanges: boolean;
  weights: Weights;
}
export interface CrossRef {
  reference: string;
  text: string;
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  depth: number;
  from: string;
  outgoingCount: number;
  incomingCount: number;
  colorDensity: ColorDensity | null;
  synonymMatchCount: number;
  synonymPairs: SynonymPair[];
  synonymPerWord: number;
  strongMatchCount: number;
  strongPerWord: number;
}
export interface ExploreResult {
  references: CrossRef[];
  uniqueReferenceCount: number;
  exploredVerses: number;
  maxDepthReached: number;
  truncated: boolean;
}

export const utils = (): CrossrefsUtilsApi => {
  const api = window.CrossrefsUtils;
  if (!api) throw new Error('Os auxiliares de referências cruzadas não estão carregados.');
  return api;
};

export function formatRef(books: BibleBook[], bookIdx: number, chapter: number, verseStart: number, verseEnd = verseStart) {
  const name = books[bookIdx].name;
  return `${name} ${chapter}:${verseStart}${verseEnd > verseStart ? `-${verseEnd}` : ''}`;
}

function refText(books: BibleBook[], b: number, c: number, vs: number, ve: number) {
  const verses = books[b].chapters[c - 1];
  const lines: string[] = [];
  for (let v = vs; v <= ve; v++) if (verses[v - 1]) lines.push(ve > vs ? `${v}. ${verses[v - 1]}` : verses[v - 1]);
  return lines.join('\n');
}

let densityCache: { key: string; map: Map<string, ColorDensity> } | null = null;

export function explore(books: BibleBook[], start: Start, o: Options): ExploreResult {
  const refs = window.TSK_REFS;
  if (!Array.isArray(refs) || !refs.length) throw new Error('Os dados de referências cruzadas não estão disponíveis.');
  const u = utils();
  const w: Weights = u.normalizeWeights(o.weights);
  const g = window;
  const strongSources = { hebrew: g.BDB_VERSE_STRONGS, greek: g.THAYER_VERSE_STRONGS, lxx: g.LXX_VERSE_STRONGS };
  const sourceTexts = start.nodes.map((n) => books[n.bookIdx]?.chapters[n.chapter - 1]?.[n.verse - 1]).filter(Boolean);
  const sourceWords = w.synonym > 0 ? u.buildSourceWordSet(sourceTexts) : Object.create(null);
  const sourceStrongs = w.strong > 0 ? u.buildSourceStrongSet(start.nodes, strongSources) : Object.create(null);
  const key = (b: number, c: number, v: number) => `${b}.${c}.${v}`;

  const needColor = o.priority === 'colored' || o.sort === 'colored';
  const sourceColored = new Set<string>();
  let density: Map<string, ColorDensity> | null = null;
  if (needColor) {
    if (!g.HighlightRankingData || !g.BibleHighlight) throw new Error('O ranking de palavras coloridas não está disponível.');
    const wkey = `${w.coloredWord}:${w.divineTerm}`;
    if (!densityCache || densityCache.key !== wkey) {
      const ranking = g.HighlightRankingData.buildRecords(books, g.BibleHighlight);
      const map = new Map<string, ColorDensity>();
      for (const r of ranking.records) map.set(key(r.bookIdx, r.chapter, r.verse), u.computeVerseDensity(r, w));
      densityCache = { key: wkey, map };
    }
    density = densityCache.map;
    const highlight = g.BibleHighlight as { stripAccents?: (word: string) => string; computeSpans: (words: string[]) => unknown[] };
    const norm = (word: string) => (highlight.stripAccents ? highlight.stripAccents(word) : word).toLocaleLowerCase('pt');
    for (const n of start.nodes) {
      const words = (books[n.bookIdx]?.chapters[n.chapter - 1]?.[n.verse - 1] ?? '').split(/\s+/).filter(Boolean);
      highlight.computeSpans(words).forEach((style: unknown, i: number) => {
        if (style && words[i]) sourceColored.add(norm(words[i]));
      });
    }
  }
  const avgDensity = (b: number, c: number, vs: number, ve: number) => {
    if (!density) return null;
    const t = { contentWordCount: 0, scorePerWord: 0, coloredWordsPerWord: 0, divineTermsPerWord: 0 };
    let n = 0;
    for (let v = vs; v <= ve; v++) {
      const d = density.get(key(b, c, v));
      if (!d) throw new Error('Não foi possível calcular a densidade colorida do intervalo.');
      t.contentWordCount += d.contentWordCount || 0;
      t.scorePerWord += d.scorePerWord;
      t.coloredWordsPerWord += d.coloredWordsPerWord;
      t.divineTermsPerWord += d.divineTermsPerWord;
      n++;
    }
    return { contentWordCount: t.contentWordCount / n, scorePerWord: t.scorePerWord / n, coloredWordsPerWord: t.coloredWordsPerWord / n, divineTermsPerWord: t.divineTermsPerWord / n };
  };
  const cmpDensity = (a: ColorDensity, b: ColorDensity, as: number, bs: number, ast: number, bst: number) => u.compareColorDensity(a, b, as, bs, ast, bst, w);

  const outgoingCache = new Map<string, number>();
  const outgoing = (b: number, c: number, v: number) => {
    const k = key(b, c, v);
    let n = outgoingCache.get(k);
    if (n === undefined) {
      n = refs[b]?.[c - 1]?.[v - 1]?.length ?? 0;
      outgoingCache.set(k, n);
    }
    return n;
  };

  const startBooks = new Set(start.nodes.map((n) => n.bookIdx));
  const allowed = (t: TskTarget) => {
    const b = t[0];
    if (o.testament === 'old' && b >= 39) return false;
    if (o.testament === 'new' && b < 39) return false;
    if (o.scope === 'same' && !startBooks.has(b)) return false;
    if (o.scope === 'other' && startBooks.has(b)) return false;
    if (o.scope === 'selected' && !o.scopeBooks.has(b)) return false;
    if (!o.includeRanges && t[2] !== t[3]) return false;
    return true;
  };

  interface Cand {
    ref: TskTarget;
    text: string;
    outgoing: number;
    colorDensity: ColorDensity | null;
    synonymMatchCount: number;
    synonymPairs: SynonymPair[];
    synonymPerWord: number;
    strongMatchCount: number;
    strongPerWord: number;
    index: number;
  }
  const compareConnections = (a: Cand, b: Cand) => {
    if (o.priority === 'colored') {
      return (a.colorDensity && b.colorDensity ? cmpDensity(a.colorDensity, b.colorDensity, a.synonymPerWord, b.synonymPerWord, a.strongPerWord, b.strongPerWord) : 0) ||
        a.ref[0] - b.ref[0] || a.ref[1] - b.ref[1] || a.ref[2] - b.ref[2] || a.index - b.index;
    }
    if (o.priority === 'connected') return b.outgoing - a.outgoing || b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord;
    if (o.priority === 'sparse') return a.outgoing - b.outgoing || b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord;
    return b.strongPerWord * w.strong + b.synonymPerWord * w.synonym - (a.strongPerWord * w.strong + a.synonymPerWord * w.synonym) || a.index - b.index;
  };

  interface Q {
    bookIdx: number;
    chapter: number;
    verse: number;
    depth: number;
  }
  const queue: Q[] = start.nodes.map((n) => ({ ...n, depth: 0 }));
  let cursor = 0;
  const bestDepth = new Map<string, number>();
  const processed = new Map<string, number>();
  interface Found {
    reference: string; text: string; bookIdx: number; chapter: number; verseStart: number; verseEnd: number;
    outgoingCount: number; colorDensity: ColorDensity | null; synonymMatchCount: number; synonymPairs: SynonymPair[];
    synonymPerWord: number; strongMatchCount: number; strongPerWord: number; incomingCount: number;
    incomingSources: Map<string, number>; incomingReferences: { from: string; depth: number }[];
  }
  const byRef = new Map<string, Found>();
  const results: Found[] = [];
  let explored = 0;
  let listed = 0;
  let maxDepth = 0;
  let truncated = false;
  const startRefs = new Set<string>();
  for (const n of start.nodes) {
    startRefs.add(formatRef(books, n.bookIdx, n.chapter, n.verse));
    bestDepth.set(key(n.bookIdx, n.chapter, n.verse), 0);
  }

  while (o.strategy === 'depth' ? queue.length > 0 : cursor < queue.length) {
    const source = o.strategy === 'depth' ? queue.pop()! : queue[cursor++];
    const sk = key(source.bookIdx, source.chapter, source.verse);
    if (source.depth >= o.depth || (processed.has(sk) && processed.get(sk)! <= source.depth)) continue;
    processed.set(sk, source.depth);
    explored++;
    if (source.depth > maxDepth) maxDepth = source.depth;
    const verseRefs = refs[source.bookIdx]?.[source.chapter - 1]?.[source.verse - 1];
    if (!verseRefs) continue;

    let targets: Cand[] = [];
    verseRefs.forEach((t, i) => {
      if (!allowed(t)) return;
      const tb = books[t[0]]?.chapters[t[1] - 1];
      if (!tb || t[2] < 1 || t[3] > tb.length) return;
      let out = 0;
      for (let v = t[2]; v <= t[3]; v++) out += outgoing(t[0], t[1], v);
      const text = refText(books, t[0], t[1], t[2], t[3]);
      const lex = u.computeTargetLexicalMetrics(sourceWords, sourceStrongs, t[0], t[1], t[2], t[3], books, strongSources, w);
      targets.push({
        ref: t,
        text,
        outgoing: out,
        colorDensity: avgDensity(t[0], t[1], t[2], t[3]),
        synonymMatchCount: lex.synonymMatchCount,
        synonymPairs: lex.synonymPairs,
        synonymPerWord: lex.synonymPerWord,
        strongMatchCount: lex.strongMatchCount,
        strongPerWord: lex.strongPerWord,
        index: i,
      });
    });
    targets.sort(compareConnections);
    targets = targets.slice(0, o.perVerseLimit);

    const next: Q[] = [];
    for (const item of targets) {
      const t = item.ref;
      const reference = formatRef(books, t[0], t[1], t[2], t[3]);
      if (startRefs.has(reference)) continue;
      const nextDepth = source.depth + 1;
      if (nextDepth > maxDepth) maxDepth = nextDepth;
      let entry = byRef.get(reference);
      if (!entry) {
        entry = {
          reference,
          text: item.text,
          bookIdx: t[0],
          chapter: t[1],
          verseStart: t[2],
          verseEnd: t[3],
          outgoingCount: item.outgoing,
          colorDensity: item.colorDensity,
          synonymMatchCount: item.synonymMatchCount,
          synonymPairs: item.synonymPairs,
          synonymPerWord: item.synonymPerWord,
          strongMatchCount: item.strongMatchCount,
          strongPerWord: item.strongPerWord,
          incomingCount: 0,
          incomingSources: new Map<string, number>(),
          incomingReferences: [],
        };
        byRef.set(reference, entry);
        results.push(entry);
      }
      if (!entry.incomingSources.has(sk)) {
        entry.incomingSources.set(sk, entry.incomingReferences.length + 1);
        entry.incomingCount++;
        entry.incomingReferences.push({ from: formatRef(books, source.bookIdx, source.chapter, source.verse), depth: nextDepth });
        listed++;
      } else {
        const occ = entry.incomingReferences[entry.incomingSources.get(sk)! - 1];
        if (nextDepth < occ.depth) occ.depth = nextDepth;
      }
      if (nextDepth < o.depth) {
        for (let v = t[2]; v <= t[3]; v++) {
          const tk = key(t[0], t[1], v);
          if (nextDepth < (bestDepth.get(tk) ?? Infinity)) {
            bestDepth.set(tk, nextDepth);
            next.push({ bookIdx: t[0], chapter: t[1], verse: v, depth: nextDepth });
          }
        }
      }
      if (listed >= o.totalLimit) {
        truncated = true;
        break;
      }
    }
    if (truncated) break;
    if (o.strategy === 'depth') for (let k = next.length - 1; k >= 0; k--) queue.push(next[k]);
    else queue.push(...next);
  }

  const occurrences: CrossRef[] = [];
  for (const it of results) {
    for (const inc of it.incomingReferences) {
      occurrences.push({
        reference: it.reference, text: it.text, bookIdx: it.bookIdx, chapter: it.chapter, verseStart: it.verseStart, verseEnd: it.verseEnd,
        depth: inc.depth, outgoingCount: it.outgoingCount, colorDensity: it.colorDensity, synonymMatchCount: it.synonymMatchCount,
        synonymPairs: it.synonymPairs, synonymPerWord: it.synonymPerWord, strongMatchCount: it.strongMatchCount, strongPerWord: it.strongPerWord,
        incomingCount: it.incomingCount, from: inc.from,
      });
    }
  }
  const canon = (a: CrossRef, b: CrossRef) => a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verseStart - b.verseStart;
  occurrences.sort((a, b) => {
    if (o.sort === 'colored') {
      if (a.colorDensity && b.colorDensity) {
        const d = cmpDensity(a.colorDensity, b.colorDensity, a.synonymPerWord, b.synonymPerWord, a.strongPerWord, b.strongPerWord);
        if (d !== 0) return d;
      }
      return canon(a, b);
    }
    const lex = b.strongPerWord - a.strongPerWord || b.synonymPerWord - a.synonymPerWord;
    if (o.sort === 'closest') return a.depth - b.depth || lex || b.incomingCount - a.incomingCount || canon(a, b);
    if (o.sort === 'incoming') return b.incomingCount - a.incomingCount || lex || a.depth - b.depth || canon(a, b);
    if (o.sort === 'outgoing') return b.outgoingCount - a.outgoingCount || lex || a.depth - b.depth || canon(a, b);
    if (o.sort === 'canonical') return canon(a, b);
    return u.computeRelevanceScore(b, w) - u.computeRelevanceScore(a, w) || lex || b.outgoingCount - a.outgoingCount || a.depth - b.depth || canon(a, b);
  });
  return { references: occurrences, uniqueReferenceCount: results.length, exploredVerses: explored, maxDepthReached: maxDepth, truncated };
}
