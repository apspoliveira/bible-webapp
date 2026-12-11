#!/usr/bin/env node
// Measures how well the paragraph -> Bible verse suggestions work, using the
// library itself as the answer key: paragraphs that cite verses.
//
//  * "esconder um": one cited passage of the paragraph is hidden (its
//    reference removed from the text and from the cited list); a hit is a
//    suggestion inside that passage (±1 verse, as neighbours are merged).
//  * "sem citações": every reference is removed and nothing is given as
//    cited; a hit is a suggestion inside any of the cited passages.
//
// Reports recall@6 (the number of suggestions the library shows) and MRR,
// per language. Same sample every run (fixed seed), so methods compare.
//
// Usage:
//   node scripts/eval_verse_suggestions.js --dump sample.json        (today's engine; keeps the sample)
//   PYTHONPATH=scripts .venv/bin/python scripts/verse_embeddings.py eval-suggestions sample.json suggestions.json
//   node scripts/eval_verse_suggestions.js --sample sample.json --suggestions suggestions.json
// Build the co-citation table without the sample first (build_cocitation.py --exclude sample.json --output …)
// and pass it to the Python step with --cocitation, or the answer key leaks in.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
}
const PER_LANGUAGE = Number(option('--per-language', 300));
const LIMIT = 6;

// ---------- the engine, as the browser loads it ----------

function loadEngine() {
  const store = {};
  const window = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    DataLoader: { isLoaded: () => true, loadMany: () => Promise.resolve(true), sizeMb: () => 0 },
    location: { search: '', href: 'http://localhost/' }
  };
  window.window = window;
  window.self = window;
  window.setTimeout = setTimeout;
  window.console = console;
  window.Promise = Promise;
  window.URLSearchParams = URLSearchParams;
  window.document = {
    createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, setAttribute() {}, addEventListener() {} }),
    addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: null
  };
  window.localStorage = window.localStorage;
  const context = vm.createContext(window);
  const files = [
    'data/bible_pt.js', 'data/highlight_words.js', 'data/tsk_refs.js', 'data/easton_pt.js',
    'data/bdb_refs.js', 'data/thayer_refs.js', 'data/lxx_refs.js',
    'src/js/refs.js', 'src/js/highlight.js', 'src/js/easton.js', 'src/js/crossrefs-utils.js',
    'src/js/sabbath-school-refs.js', 'src/js/sabbath-school-bible-search.js', 'src/js/sabbath-school-study.js'
  ];
  for (const file of files) {
    let code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    // top-level const/let of data files stay script-scoped in a vm: expose them
    code = code.replace(/^(?:const|let)\s+([A-Z_][A-Z0-9_]*)\s*=/m, 'var $1 =');
    vm.runInContext(code, context, { filename: file });
  }
  return window;
}

// ---------- the answer key ----------

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.json')) out.push(full);
  }
  return out;
}

// "(João 3:16)", "1 Cor. 13:4-7; 14:1", "Rom 8, 28" ... removed from the text
const REF = /\(?\b(?:[1-3]\s?)?[A-ZÀ-Ý][a-zà-ÿ]+\.?\s+\d{1,3}\s?[:.,]\s?\d{1,3}(?:\s?[-–]\s?\d{1,3})?(?:\s?[;,]\s?(?:\d{1,3}\s?:\s?)?\d{1,3}(?:\s?[-–]\s?\d{1,3})?)*\)?/g;

function stripRefs(text) {
  return text.replace(REF, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
}

// consecutive cited verses form one passage
function passages(verses) {
  const sorted = verses.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const out = [];
  for (const v of sorted) {
    const last = out[out.length - 1];
    if (last && last.b === v[0] && last.c === v[1] && v[2] <= last.end + 1) last.end = Math.max(last.end, v[2]);
    else out.push({ b: v[0], c: v[1], start: v[2], end: v[2] });
  }
  return out;
}

function buildSample() {
  const rng = mulberry32(20261211);
  const pools = { por: [], eng: [] };
  const files = walk(path.join(ROOT, 'data', 'study-books', 'revistas'), []).sort();
  for (const file of files) {
    let book;
    try { book = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { continue; }
    if (!book || !Array.isArray(book.lines) || !book.references || !pools[book.language]) continue;
    const byLine = new Map();
    for (const [key, lines] of Object.entries(book.references)) {
      const v = key.split('.').map(Number);
      if (v.length !== 3 || v.some(isNaN)) continue;
      for (const line of lines) {
        if (!byLine.has(line)) byLine.set(line, []);
        byLine.get(line).push(v);
      }
    }
    for (const [line, verses] of byLine) {
      const text = String(book.lines[line] || '');
      const clean = stripRefs(text);
      if (clean.split(/\s+/).length < 30) continue;
      const ps = passages(verses);
      if (ps.length < 2 || ps.length > 12) continue;
      pools[book.language].push({ book: book.id, line, text: clean, passages: ps });
    }
  }
  const sample = [];
  for (const language of Object.keys(pools)) {
    const pool = pools[language];
    // shuffle, at most 3 paragraphs per book so one magazine does not dominate
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const perBook = {};
    for (const item of pool) {
      if (sample.filter((s) => s.language === language).length >= PER_LANGUAGE) break;
      perBook[item.book] = (perBook[item.book] || 0) + 1;
      if (perBook[item.book] > 3) continue;
      item.language = language;
      item.hidden = Math.floor(rng() * item.passages.length);
      sample.push(item);
    }
    console.error(`${language}: ${pool.length} parágrafos com 2+ passagens citadas; amostra ${sample.filter((s) => s.language === language).length}`);
  }
  return sample;
}

// ---------- scoring ----------

function versesOf(ps) {
  const out = [];
  for (const p of ps) for (let v = p.start; v <= Math.min(p.end, p.start + 30); v++) out.push([p.b, p.c, v]);
  return out;
}

function inside(result, ps) {
  return ps.some((p) => result.b === p.b && result.c === p.c && result.v >= p.start - 1 && result.v <= p.end + 1);
}

function verseTextPt(window, c) {
  const book = window.BIBLE_PT[c[0]];
  return (book && book.chapters[c[1] - 1] && book.chapters[c[1] - 1][c[2] - 1]) || '';
}

// What the library hands to the engine (study-library.js paragraphBible):
// Portuguese prose as is; for other languages, the Portuguese text of the
// verses the paragraph cites.
function engineInput(window, item, cited) {
  if (item.language === 'por') return item.text;
  return cited.slice(0, 6).map((c) => verseTextPt(window, c)).join(' ');
}

// suggest({ text, cited, item, index, mode }) -> [{b, c, v}] best first
async function evaluate(window, sample, suggest) {
  const rows = [];
  for (let index = 0; index < sample.length; index++) {
    const item = sample[index];
    const hidden = item.passages[item.hidden];
    const kept = item.passages.filter((p, i) => i !== item.hidden);
    for (const mode of ['esconder um', 'sem citações']) {
      const cited = mode === 'esconder um' ? versesOf(kept) : [];
      const target = mode === 'esconder um' ? [hidden] : item.passages;
      const results = await suggest({ text: engineInput(window, item, cited), cited, item, index, mode });
      const rank = results.slice(0, LIMIT).findIndex((r) => inside(r, target));
      rows.push({ language: item.language, mode, rank: rank + 1, empty: !results.length });
    }
  }
  const summary = {};
  for (const r of rows) {
    const key = r.language + ' · ' + r.mode;
    const s = summary[key] || (summary[key] = { n: 0, hits: 0, rr: 0, empty: 0 });
    s.n++;
    if (r.rank) { s.hits++; s.rr += 1 / r.rank; }
    if (r.empty) s.empty++;
  }
  for (const s of Object.values(summary)) {
    s.recall = +(s.hits / s.n).toFixed(3);
    s.mrr = +(s.rr / s.n).toFixed(3);
    delete s.rr;
  }
  return summary;
}

// ---------- methods ----------

const POOL = 24;

// Today's engine (sabbath-school-study.js), its whole ranked pool.
function currentPool(engine) {
  const cache = new Map();
  return ({ text, cited, index, mode }) => {
    const key = index + '|' + mode;
    if (!cache.has(key)) {
      const out = text.split(/\s+/).length >= 4 ? engine.forParagraph({ text, cited, background: '', dayCited: cited }, POOL) : [];
      cache.set(key, out.filter((r) => r.passage).sort((a, b) => a.rank - b.rank)
        .map((r) => ({ b: r.passage.bookIdx, c: r.passage.chapter, v: r.passage.verseStart })));
    }
    return cache.get(key);
  };
}

// Verses cited together with the paragraph's cited verses elsewhere in the library.
function cocitedPool(table, cited) {
  const score = new Map();
  for (const c of cited.slice(0, 40)) {
    for (const [key, s] of table[c.join('.')] || []) score.set(key, (score.get(key) || 0) + s);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 50).map(([key]) => {
    const [b, c, v] = key.split('.').map(Number);
    return { b, c, v };
  });
}

// Reciprocal-rank fusion of the lists; cited verses out, one verse per neighbourhood.
function fuse(lists, cited, k) {
  const exclude = new Set(cited.map((c) => c.join('.')));
  const score = new Map(), verse = new Map();
  for (const { weight, list } of lists) {
    if (!weight) continue;
    list.slice(0, 50).forEach((r, i) => {
      const key = r.b + '.' + r.c + '.' + r.v;
      if (exclude.has(key)) return;
      score.set(key, (score.get(key) || 0) + weight / (k + i + 1));
      verse.set(key, r);
    });
  }
  const seen = new Set(), out = [];
  for (const key of [...score.keys()].sort((a, b) => score.get(b) - score.get(a))) {
    const r = verse.get(key);
    const near = r.b + '.' + r.c + '.' + Math.floor(r.v / 3);
    if (seen.has(near)) continue;
    seen.add(near);
    out.push(r);
    if (out.length >= LIMIT) break;
  }
  return out;
}

// The app's own merge (sabbath-school-study.js), fed with the server's lists
// precomputed for the sample (--suggestions, from scripts/verse_embeddings.py:
// see suggestionsForSample below).
function appMethod(window, engine, suggestions) {
  return async ({ text, cited, item, index, mode }) => {
    const info = { text, cited, background: '', dayCited: cited, language: item.language,
      semanticText: item.language === 'por' ? '' : item.text };
    const extra = suggestions[index + '|' + mode];
    if (extra) window.SabbathStudy.setSuggestions(info, extra);
    if (text.split(/\s+/).length < 4 && !(extra && Object.keys(extra.semantic || {}).length)) return [];
    return engine.forParagraph(info, LIMIT).filter((r) => r.passage)
      .map((r) => ({ b: r.passage.bookIdx, c: r.passage.chapter, v: r.passage.verseStart }));
  };
}

async function main() {
  const t0 = Date.now();
  const window = loadEngine();
  const engine = await window.SabbathStudy.paragraphEngine();
  const sample = option('--sample') ? JSON.parse(fs.readFileSync(option('--sample'), 'utf8')) : buildSample();
  if (option('--dump')) fs.writeFileSync(option('--dump'), JSON.stringify(sample));
  const current = currentPool(engine);
  if (option('--pools')) {
    // today's ranked pool for every paragraph and mode, for the experiments in Python
    const pools = {};
    for (let index = 0; index < sample.length; index++) {
      const item = sample[index];
      const kept = item.passages.filter((p, i) => i !== item.hidden);
      for (const mode of ['esconder um', 'sem citações']) {
        const cited = mode === 'esconder um' ? versesOf(kept) : [];
        pools[index + '|' + mode] = current({ text: engineInput(window, item, cited), cited, item, index, mode })
          .map((r) => r.b + '.' + r.c + '.' + r.v);
      }
      if (index % 500 === 0) console.error(`${index}/${sample.length}`);
    }
    fs.writeFileSync(option('--pools'), JSON.stringify(pools));
    return;
  }
  const report = {};
  report['atual'] = await evaluate(window, sample, async (q) => current(q).slice(0, LIMIT));
  if (option('--suggestions')) {
    const suggestions = JSON.parse(fs.readFileSync(option('--suggestions'), 'utf8'));
    report['atual + sentido + citados juntos (app)'] = await evaluate(window, sample, appMethod(window, engine, suggestions));
  }
  const semantic = option('--semantic') ? JSON.parse(fs.readFileSync(option('--semantic'), 'utf8')) : null;
  const cocitation = option('--cocitation') ? JSON.parse(fs.readFileSync(option('--cocitation'), 'utf8')) : null;
  if (semantic || cocitation) {
    const bibles = semantic ? Object.keys(semantic) : [null];
    const grid = [];
    for (const bible of bibles) {
      for (const ws of semantic ? [0, 0.5, 1, 1.5, 2] : [0]) for (const wco of cocitation ? [0, 0.5, 1, 2] : [0]) {
        grid.push({ bible, wc: 1, ws, wco });
      }
    }
    grid.push(...bibles.map((bible) => ({ bible, wc: 0, ws: 1, wco: 0 })));
    if (cocitation) grid.push({ bible: null, wc: 0, ws: 0, wco: 1 });
    for (const g of grid) {
      if (!g.ws && g.bible !== bibles[0]) continue;
      const name = `atual ${g.wc} · sentido ${g.ws}${g.ws ? ' (' + g.bible + ')' : ''} · citados juntos ${g.wco}`;
      report[name] = await evaluate(window, sample, async (q) => {
        const sem = g.ws ? semantic[g.bible][q.index].map(([b, c, v]) => ({ b, c, v })) : [];
        const co = g.wco ? cocitedPool(cocitation, q.cited) : [];
        return fuse([{ weight: g.wc, list: current(q) }, { weight: g.ws, list: sem }, { weight: g.wco, list: co }], q.cited, 10);
      });
    }
  }
  const rows = {};
  for (const [name, summary] of Object.entries(report)) {
    rows[name] = {};
    for (const [key, s] of Object.entries(summary)) rows[name][key] = s.recall;
  }
  console.log('recall@6 (fração dos parágrafos em que o versículo escondido está entre as 6 sugestões)');
  console.table(rows);
  if (option('--json')) fs.writeFileSync(option('--json'), JSON.stringify(report, null, 1));
  console.error(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}

module.exports = { loadEngine, buildSample, evaluate, stripRefs, passages, fuse, cocitedPool, LIMIT };

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
