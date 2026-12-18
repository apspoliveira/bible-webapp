// Thompson Chain exploration, ported from src/js/tcr-chain.js. The data
// (window.TCR_TOPICS / TCR_VERSES) comes from data/tcr_refs.js.
import type { BibleBook } from '@/lib/legacy';

export type Priority = 'level' | 'topic' | 'topics' | 'canonical';
export type Testament = 'both' | 'old' | 'new';

export interface Position {
  bookIdx: number;
  chapter: number;
  verse: number;
}

export interface ChainNode extends Position {
  depth: number;
  from: string;
  fromNode: Position;
  topic: string;
  topicCount: number;
}

export interface ChainOptions {
  testament: Testament;
  books: Set<number>;
  priority: Priority;
}

export interface ChainResult {
  topics: string[];
  verses: ChainNode[];
  truncated: boolean;
}

interface Ref {
  bookIdx: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}
interface Section {
  name: string;
  references: Ref[];
  seen: Set<string>;
  depth: number;
}
interface Structure {
  references: Ref[];
  sections: Section[];
}
interface Group {
  name: string;
  references: Ref[];
}
interface Pending {
  ref: Ref;
  depth: number;
  from: string;
  fromNode: Position;
  topic: string;
}

export function referenceName(books: BibleBook[], p: Position) {
  return `${books[p.bookIdx].name} ${p.chapter}:${p.verse}`;
}

export function verseText(books: BibleBook[], p: Position) {
  return books[p.bookIdx]?.chapters[p.chapter - 1]?.[p.verse - 1] ?? '';
}

function referencesInLine(line: string): Ref[] {
  // DOMParser builds an inert document: nothing in the text can run while the links are read.
  const box = new DOMParser().parseFromString(`<body>${window.BibleRefs!.linkify(line)}</body>`, 'text/html').body;
  const found: Ref[] = [];
  box.querySelectorAll<HTMLAnchorElement>('a.ref').forEach((a) => {
    const [bookIdx, chapter, verseStart, verseEnd] = (a.dataset.ref ?? '').split('.').map(Number);
    found.push({ bookIdx, chapter, verseStart, verseEnd });
  });
  return found;
}

const structureCache = new Map<number, Structure>();

function topicStructure(topicId: number, cache: Map<number, Structure>): Structure {
  const cached = cache.get(topicId);
  if (cached) return cached;
  const topic = window.TCR_TOPICS![topicId];
  if (!topic) {
    const empty = { references: [], sections: [] };
    cache.set(topicId, empty);
    return empty;
  }
  let path: { id: string; label: string }[] = [];
  const sections = new Map<string, Section>();
  const references: Ref[] = [];
  const seenReferences = new Set<string>();
  let headingId = 0;

  const addToSection = (key: string, name: string, depth: number, found: Ref[]) => {
    let section = sections.get(key);
    if (!section) {
      section = { name, references: [], seen: new Set(), depth };
      sections.set(key, section);
    }
    for (const ref of found) {
      const k = `${ref.bookIdx}.${ref.chapter}.${ref.verseStart}.${ref.verseEnd}`;
      if (!seenReferences.has(k)) {
        seenReferences.add(k);
        references.push(ref);
      }
      if (!section.seen.has(k)) {
        section.seen.add(k);
        section.references.push(ref);
      }
    }
  };

  const addReferences = (found: Ref[]) => {
    if (!found.length) return;
    const ancestors: string[] = [];
    const keys: string[] = [];
    path.forEach((p, i) => {
      ancestors.push(p.label);
      keys.push(p.id);
      addToSection(keys.join('\u0000'), ancestors.join(' › '), i + 1, found);
    });
    if (!path.length) addToSection('', 'Referências gerais', 0, found);
  };

  for (const rawLine of topic[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const found = referencesInLine(line);
    if (found.length) {
      addReferences(found);
      continue;
    }
    if (/^(?:--SEE\b|&\s*)/i.test(line)) continue;
    const letter = /^\(([A-Z])\)\s*(.*)$/.exec(line);
    const number = /^\((\d+)\)\s*(.*)$/.exec(line);
    const lower = /^\(([a-z])\)\s*(.*)$/.exec(line);
    const dash = /^---+\s*(.*)$/.exec(line);
    if (letter) path = [{ id: String(++headingId), label: letter[2].trim() || line }];
    else if (number) path = [...path.slice(0, 1), { id: String(++headingId), label: number[2].trim() || line }];
    else if (lower) path = [...path.slice(0, 2), { id: String(++headingId), label: lower[2].trim() || line }];
    else if (dash) path = [...path.slice(0, 3), { id: String(++headingId), label: dash[1].trim() || line }];
  }
  const structure = { references, sections: [...sections.values()] };
  cache.set(topicId, structure);
  return structure;
}

function groupsForVerse(p: Position, cache: Map<number, Structure>): Group[] {
  const topicIds = window.TCR_VERSES![`${p.bookIdx}.${p.chapter}.${p.verse}`] ?? [];
  const groups: Group[] = [];
  for (const topicId of topicIds) {
    const topic = window.TCR_TOPICS![topicId];
    if (!topic) continue;
    const structure = topicStructure(topicId, cache);
    const matching = structure.sections.filter((s) =>
      s.references.some((r) => r.bookIdx === p.bookIdx && r.chapter === p.chapter && p.verse >= r.verseStart && p.verse <= r.verseEnd),
    );
    if (matching.length) {
      const deepest = Math.max(...matching.map((s) => s.depth));
      for (const s of matching) if (s.depth === deepest) groups.push({ name: `${topic[0]} › ${s.name}`, references: s.references });
    } else if (structure.references.length) {
      groups.push({ name: topic[0], references: structure.references });
    }
  }
  return groups;
}

function bookAllowed(bookIdx: number, o: ChainOptions) {
  if (o.testament === 'old' && bookIdx >= 39) return false;
  if (o.testament === 'new' && bookIdx < 39) return false;
  return o.books.has(bookIdx);
}

export function allowedBookCount(total: number, o: ChainOptions) {
  let n = 0;
  for (let i = 0; i < total; i++) if (bookAllowed(i, o)) n++;
  return n;
}

export function explore(
  books: BibleBook[],
  startNodes: Position[],
  depthLimit: number,
  verseLimit: number,
  o: ChainOptions,
): ChainResult {
  const verseTopics = window.TCR_VERSES ?? {};
  const cache = structureCache;
  const startTopicNames = new Set<string>();
  const visited = new Set<string>();
  const nodes: ChainNode[] = [];
  let truncated = false;

  const addTopicReferences = (out: Pending[], groups: Group[], depth: number, from: Position) => {
    for (const group of groups) {
      for (const ref of group.references) {
        if (!bookAllowed(ref.bookIdx, o)) continue;
        for (let verse = ref.verseStart; verse <= ref.verseEnd; verse++) {
          const key = `${ref.bookIdx}.${ref.chapter}.${verse}`;
          if (visited.has(key)) continue;
          visited.add(key);
          out.push({
            ref: { bookIdx: ref.bookIdx, chapter: ref.chapter, verseStart: verse, verseEnd: verse },
            depth,
            from: referenceName(books, from),
            fromNode: from,
            topic: group.name,
          });
        }
      }
    }
  };

  const hasMore = (groups: Group[]) =>
    groups.some((g) =>
      g.references.some((ref) => {
        if (!bookAllowed(ref.bookIdx, o)) return false;
        const verses = books[ref.bookIdx]?.chapters[ref.chapter - 1];
        for (let v = ref.verseStart; v <= ref.verseEnd; v++) {
          if (!visited.has(`${ref.bookIdx}.${ref.chapter}.${v}`) && verses && v <= verses.length) return true;
        }
        return false;
      }),
    );

  let frontier: Pending[] = [];
  for (const node of startNodes) {
    visited.add(`${node.bookIdx}.${node.chapter}.${node.verse}`);
    const groups = groupsForVerse(node, cache);
    groups.forEach((g) => startTopicNames.add(g.name));
    addTopicReferences(frontier, groups, 1, node);
  }

  while (frontier.length) {
    const depth = frontier[0].depth;
    let valid = frontier.filter((item) => {
      const verses = books[item.ref.bookIdx]?.chapters[item.ref.chapter - 1];
      return verses && item.ref.verseStart >= 1 && item.ref.verseEnd <= verses.length;
    });
    const remaining = verseLimit - nodes.length;
    if (valid.length > remaining) {
      valid = valid.slice(0, remaining);
      truncated = true;
    }
    for (const item of valid) {
      const { ref } = item;
      nodes.push({
        bookIdx: ref.bookIdx,
        chapter: ref.chapter,
        verse: ref.verseStart,
        depth: item.depth,
        from: item.from,
        fromNode: item.fromNode,
        topic: item.topic,
        topicCount: (verseTopics[`${ref.bookIdx}.${ref.chapter}.${ref.verseStart}`] ?? []).length,
      });
    }
    if (truncated || depth >= depthLimit) break;
    if (nodes.length >= verseLimit) {
      truncated = valid.some((item) => hasMore(groupsForVerse({ bookIdx: item.ref.bookIdx, chapter: item.ref.chapter, verse: item.ref.verseStart }, cache)));
      break;
    }
    const next: Pending[] = [];
    for (const item of valid) {
      const at = { bookIdx: item.ref.bookIdx, chapter: item.ref.chapter, verse: item.ref.verseStart };
      addTopicReferences(next, groupsForVerse(at, cache), depth + 1, at);
    }
    frontier = next;
  }

  nodes.sort((a, b) => {
    const canonical = a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse;
    if (o.priority === 'canonical') return canonical;
    if (o.priority === 'topic') return a.topic.localeCompare(b.topic, 'pt-PT') || a.depth - b.depth || canonical;
    if (o.priority === 'topics') return b.topicCount - a.topicCount || a.depth - b.depth || canonical;
    return a.depth - b.depth || canonical;
  });
  return { topics: [...startTopicNames], verses: nodes, truncated };
}

export interface Theme {
  full: string;
  label: string;
  count: number;
  depth: number;
}
export interface ThemeTopic {
  name: string;
  count: number;
  themes: Theme[];
}

// ---- Portuguese names (data/tcr_pt.json: { names, subs } English → Portuguese; falls back to English)
let pt: { names: Record<string, string>; subs: Record<string, string> } = { names: {}, subs: {} };
let ptLoading: Promise<void> | null = null;
export function loadThompsonPt(): Promise<void> {
  ptLoading ??= fetch('/data/tcr_pt.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (j) pt = j;
    })
    .catch(() => {});
  return ptLoading;
}
/** The English → Portuguese pairs (topic names and headings), used to search in both languages. */
export function thompsonPtPairs(): [string, string][] {
  return [...Object.entries(pt.names), ...Object.entries(pt.subs)];
}
/** Translates "Topic › Section › Sub" part by part. */
export function trTopic(path: string): string {
  return path
    .split(' › ')
    .map((p, i) => (i === 0 ? pt.names[p] : pt.subs[p] ?? pt.names[p]) ?? p)
    .join(' › ');
}

/** Every distinct "topic › section › subsection" in the chain, grouped by topic. */
export function themeTree(verses: ChainNode[]): ThemeTopic[] {
  const topics = new Map<string, { name: string; count: number; themes: Map<string, Theme> }>();
  for (const item of verses) {
    const [head, ...rest] = item.topic.split(' › ');
    let topic = topics.get(head);
    if (!topic) topics.set(head, (topic = { name: head, count: 0, themes: new Map() }));
    let theme = topic.themes.get(item.topic);
    if (!theme) topic.themes.set(item.topic, (theme = { full: item.topic, label: rest.join(' › ') || 'Referências gerais do tópico', count: 0, depth: item.depth }));
    theme.count++;
    theme.depth = Math.min(theme.depth, item.depth);
    topic.count++;
  }
  return [...topics.values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-PT'))
    .map((t) => ({
      name: trTopic(t.name),
      count: t.count,
      themes: [...t.themes.values()].map((th) => ({ ...th, label: th.label === 'Referências gerais do tópico' ? th.label : trTopic(`x › ${th.label}`).slice(4) })).sort((a, b) => a.depth - b.depth || a.label.localeCompare(b.label, 'pt-PT')),
    }));
}

export function buildDownload(books: BibleBook[], startRef: string, result: ChainResult, summary: string, verseLimit: number) {
  const lines = [
    'Cadeia de versículos Thompson',
    `Passagem inicial: ${startRef}`,
    summary,
    '',
    'Tópicos ligados ao versículo inicial:',
    result.topics.length ? result.topics.join('; ') : 'Nenhum tópico Thompson indexado.',
    '',
    'Versículos na cadeia:',
  ];
  result.verses.forEach((item, index) => {
    lines.push(`${index + 1}. ${referenceName(books, item)} (nível ${item.depth}; tópico: ${item.topic}; ${item.topicCount} tópicos associados; a partir de ${item.from})`);
    lines.push(`Texto de origem (${item.from}): ${verseText(books, item.fromNode) || 'Texto indisponível nesta tradução.'}`);
    lines.push(verseText(books, item) || 'Texto indisponível nesta tradução.');
    lines.push('');
  });
  if (!result.verses.length) lines.push('Não foram encontradas outras passagens nos tópicos deste versículo.');
  if (result.truncated) lines.push('', `Aviso: resultados limitados a ${verseLimit} versículos.`);
  return lines.join('\r\n');
}

// ---- browsing the topics themselves (the book has ~4000 of them, most with sub-topics)
export interface TopicSection {
  name: string;
  depth: number;
  verses: number;
  refs: Ref[];
}
export interface TopicInfo {
  id: number;
  name: string;
  verses: number;
  sections: TopicSection[];
  refs: Ref[];
}

export function topicNames(): { id: number; name: string; en: string }[] {
  return (window.TCR_TOPICS ?? []).map((t, id) => ({ id, name: pt.names[t[0]] ?? t[0], en: t[0] }));
}

function countVerses(refs: Ref[]) {
  return refs.reduce((n, r) => n + Math.max(0, r.verseEnd - r.verseStart + 1), 0);
}

/** Parses one topic into its sections (lazy: only for topics the person opens or selects). */
export function topicInfo(id: number): TopicInfo {
  const st = topicStructure(id, structureCache);
  return {
    id,
    name: trTopic(window.TCR_TOPICS![id][0]),
    verses: countVerses(st.references),
    refs: st.references,
    sections: st.sections.filter((s) => s.depth > 0).map((s) => ({ name: trTopic(`x › ${s.name}`).slice(4), depth: s.depth, verses: countVerses(s.references), refs: s.references })),
  };
}

/** Every verse of the chosen topics/sub-topics, in Bible order, with the theme each one came from. */
export function themeNodes(books: BibleBook[], selection: Set<string>): { nodes: ChainNode[]; start: Position[] } {
  const verseTopics = window.TCR_VERSES ?? {};
  const seen = new Map<string, ChainNode>();
  const add = (refs: Ref[], theme: string) => {
    for (const r of refs) {
      for (let v = r.verseStart; v <= r.verseEnd; v++) {
        if (!books[r.bookIdx]?.chapters[r.chapter - 1]?.[v - 1]) continue;
        const key = `${r.bookIdx}.${r.chapter}.${v}`;
        if (seen.has(key)) continue;
        const at = { bookIdx: r.bookIdx, chapter: r.chapter, verse: v };
        seen.set(key, { ...at, depth: 0, from: theme, fromNode: at, topic: theme, topicCount: (verseTopics[key] ?? []).length });
      }
    }
  };
  for (const item of selection) {
    const [kind, idText, sectionText] = item.split(':');
    const info = topicInfo(Number(idText));
    if (kind === 't') add(info.refs, info.name);
    else {
      const section = info.sections[Number(sectionText)];
      if (section) add(section.refs, `${info.name} › ${section.name}`);
    }
  }
  const nodes = [...seen.values()].sort((a, b) => a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse);
  return { nodes, start: nodes.map((n) => ({ bookIdx: n.bookIdx, chapter: n.chapter, verse: n.verse })) };
}
