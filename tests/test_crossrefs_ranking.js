'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadUtils() {
  const window = {};
  const context = vm.createContext({ window });
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'crossrefs-utils.js'), 'utf8'),
    context,
    { filename: 'crossrefs-utils.js' }
  );
  return window.CrossrefsUtils;
}

test('occurrence viewer shows one excerpt at a time and respects available evidence', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'crossrefs.js'), 'utf8');
  const start = script.indexOf('  function createEvidenceViewer(');
  const end = script.indexOf('  function renderProphecyReferences(', start);
  assert.ok(start >= 0 && end > start);
  function element(tag) {
    return {
      tag, children: [], dataset: {}, listeners: {},
      appendChild(child) { this.children.push(child); },
      setAttribute() {},
      addEventListener(name, callback) { this.listeners[name] = callback; },
      click() { if (!this.disabled) this.listeners.click(); }
    };
  }
  const viewer = vm.runInNewContext(script.slice(start, end) + '\ncreateEvidenceViewer', {
    document: { createElement: element }, encodeURIComponent
  });
  const result = viewer({
    evidenceCount: 8,
    evidence: [
      { bookId: 'first', bookTitle: 'Primeiro', sectionTitle: 'A', line: 0, excerpt: 'Um' },
      { bookId: 'second', bookTitle: 'Segundo', sectionTitle: 'B', line: 1, excerpt: 'Dois' }
    ]
  }, 'prophecy', 'Ver ocorrências');
  const entry = result.children[1];
  const controls = result.children[2].children;
  assert.equal(entry.children[1].textContent, 'Um');
  assert.equal(controls[0].disabled, true);
  assert.match(controls[1].textContent, /1 de 2 disponíveis · 8 encontradas/);
  controls[2].click();
  assert.equal(entry.children[1].textContent, 'Dois');
  assert.match(entry.children[0].href, /studyBook=second&sourceLine=1/);
  assert.equal(controls[2].disabled, true);
  controls[0].click();
  assert.equal(entry.children[1].textContent, 'Um');
});

test('excludes Portuguese stop words when computing weighted points-per-word density', () => {
  const utils = loadUtils();

  // "O Senhor é a minha luz e a minha salvação."
  // Stop words: O, é, a, minha, e, a, minha -> 7 stop words
  // Content words: Senhor, luz, salvação -> 3 content words
  const density = utils.computeVerseDensity({
    text: 'O Senhor é a minha luz e a minha salvação.',
    score: 4,
    coloredWords: 3,
    divineTerms: ['Senhor']
  });

  assert.equal(density.contentWordCount, 3);
  assert.ok(Math.abs(density.scorePerWord - (4 / 3)) < 1e-9);
  assert.equal(density.coloredWordsPerWord, 1);
  assert.ok(Math.abs(density.divineTermsPerWord - (1 / 3)) < 1e-9);
});

test('handles verses containing only stop words safely', () => {
  const utils = loadUtils();
  const density = utils.computeVerseDensity({
    text: 'E ele se foi para a sua casa? Não, para lá.',
    score: 0,
    coloredWords: 0,
    divineTerms: []
  });

  // "casa" is a content word, "lá" is also not in stop words -> let's test pure stop words
  const pureStop = utils.computeVerseDensity({
    text: 'E ele não foi com os seus.',
    score: 1,
    coloredWords: 0,
    divineTerms: ['ele']
  });

  assert.ok(density.contentWordCount >= 1);
  assert.equal(pureStop.contentWordCount, 0);
  assert.equal(pureStop.scorePerWord, 0);
});

test('detects synonyms of source verse words and ignores exact matches or stop words', () => {
  const utils = loadUtils();
  const sourceWords = utils.buildSourceWordSet([
    'O Senhor é o meu pastor; nada me faltará.'
  ]);

  const withSynonyms = utils.findSynonymMatches(
    sourceWords,
    'O Soberano apascenta o rebanho para que não haja necessidade.'
  );
  assert.equal(withSynonyms.count, 4);
  assert.deepEqual(
    Array.from(withSynonyms.pairs, p => p.target),
    ['soberano', 'apascenta', 'rebanho', 'necessidade']
  );

  const exactOnly = utils.findSynonymMatches(
    sourceWords,
    'O meu pastor é fiel.'
  );
  assert.equal(exactOnly.count, 0);
});

test('ranks cross-references with synonyms higher in colored density comparison', () => {
  const utils = loadUtils();
  const baseA = utils.computeVerseDensity({
    text: 'A misericórdia traz descanso e alegria.',
    score: 4,
    coloredWords: 4,
    divineTerms: []
  });
  const baseB = utils.computeVerseDensity({
    text: 'A compaixão traz serenidade e júbilo.',
    score: 4,
    coloredWords: 4,
    divineTerms: []
  });

  assert.equal(baseA.scorePerWord, baseB.scorePerWord);
  // B has higher synonym density per word than A
  const cmp = utils.compareColorDensity(baseA, baseB, 0, 2 / 3, 0, 0);
  assert.ok(cmp > 0, 'Expected verse with higher synonym density to rank higher');
});

test('excludes Strong concordance stop words and matches OT-to-NT via LXX Strongs', () => {
  const utils = loadUtils();
  const strongSources = {
    hebrew: [[[['H7225', 'H1254', 'H430', 'H853']]]], // Gen 1:1 (H853 is stop word)
    lxx: [[[['G1722', 'G746', 'G4160', 'G3588', 'G2316']]]], // Gen 1:1 LXX (G1722, G3588 are stop words)
    greek: (() => {
      const arr = new Array(43);
      arr[42] = [[['G1722', 'G746', 'G2258', 'G3588', 'G3056', 'G2316']]]; // John 1:1
      return arr;
    })()
  };

  const sourceStrongs = utils.buildSourceStrongSet(
    [{ bookIdx: 0, chapter: 1, verse: 1 }],
    strongSources
  );

  // H853, G1722, G3588 must be excluded as Strong stop words
  assert.equal(sourceStrongs.H853, undefined);
  assert.equal(sourceStrongs.G1722, undefined);
  assert.equal(sourceStrongs.G3588, undefined);
  assert.equal(sourceStrongs.G746, true);
  assert.equal(sourceStrongs.G2316, true);

  const match = utils.findStrongMatches(sourceStrongs, 42, 1, 1, 1, strongSources);
  assert.equal(match.count, 2);
  assert.deepEqual(Array.from(match.codes), ['G746', 'G2316']);
});

test('applies custom weights to colored density, synonyms, Strongs, and relevance', () => {
  const utils = loadUtils();
  const densityDefault = utils.computeVerseDensity({
    text: 'Deus é amor e paz.',
    score: 4,
    coloredWords: 3,
    divineTerms: ['Deus']
  });
  // Content words: Deus, amor, paz -> 3
  assert.equal(densityDefault.contentWordCount, 3);
  assert.ok(Math.abs(densityDefault.scorePerWord - (4 / 3)) < 1e-9);

  const densityWeighted = utils.computeVerseDensity({
    text: 'Deus é amor e paz.',
    score: 4,
    coloredWords: 3,
    divineTerms: ['Deus']
  }, { coloredWord: 2, divineTerm: 5 });
  // (3*2 + 1*5) / 3 = 11/3
  assert.ok(Math.abs(densityWeighted.scorePerWord - (11 / 3)) < 1e-9);

  const effective = utils.effectiveColoredScore(
    densityWeighted,
    2 / 3,
    3 / 3,
    { coloredWord: 2, divineTerm: 5, synonym: 1.5, strong: 4 }
  );
  // 11/3 + (2/3)*1.5 + (3/3)*4 = 11/3 + 1 + 4 = 26/3
  assert.ok(Math.abs(effective - (26 / 3)) < 1e-9);

  const rel = utils.computeRelevanceScore(
    { incomingCount: 4, synonymPerWord: 0.5, strongPerWord: 0.25 },
    { incoming: 1, synonym: 2, strong: 4 }
  );
  assert.equal(rel, 4 * 1 + 0.5 * 2 + 0.25 * 4);

  const combined = utils.computeWeightedScore({
    colorDensity: { scorePerWord: 11 / 3 },
    incomingCount: 4,
    synonymPerWord: 0.5,
    strongPerWord: 0.25
  }, { incoming: 1, synonym: 2, strong: 4 });
  assert.ok(Math.abs(combined - (11 / 3 + rel)) < 1e-9);
});

test('computes word-weighted synonym and Strong averages across a verse range', () => {
  const utils = loadUtils();
  const books = [{
    name: 'Salmos',
    chapters: [[
      'O Senhor é o meu pastor.', // content words: Senhor, pastor -> 2
      'O Soberano apascenta o rebanho e traz paz.' // content words: Soberano, apascenta, rebanho, traz, paz -> 5
    ]]
  }];
  const strongSources = {
    hebrew: [[[['H3068', 'H7462'], ['H113', 'H7462', 'H5739']]]],
    lxx: [[[['G2962', 'G4165'], ['G1203', 'G4165', 'G4167']]]]
  };
  const sourceWords = utils.buildSourceWordSet(['O Senhor é o meu pastor.']);
  const sourceStrongs = utils.buildSourceStrongSet([{ bookIdx: 0, chapter: 1, verse: 1 }], strongSources);

  // Range 1:1-2 has 2 + 5 = 7 content words (ignoring stop words and verse prefixes)
  const metrics = utils.computeTargetLexicalMetrics(
    sourceWords, sourceStrongs, 0, 1, 1, 2, books, strongSources,
    { synonym: 1, strong: 1 }
  );
  assert.equal(metrics.contentWordCount, 7);
  // Synonyms in range: soberano, apascenta, rebanho -> 3 / 7
  assert.equal(metrics.synonymMatchCount, 3);
  assert.ok(Math.abs(metrics.synonymPerWord - (3 / 7)) < 1e-9);
  // Strongs in range: H3068, H7462, G2962, G4165 -> 4 / 7
  assert.equal(metrics.strongMatchCount, 4);
  assert.ok(Math.abs(metrics.strongPerWord - (4 / 7)) < 1e-9);
});

test('parses single verses, same-chapter ranges, cross-chapter ranges, and whole chapters', () => {
  const utils = loadUtils();
  const books = new Array(19).fill(null).map(() => ({ name: 'Outro', chapters: [['v']] }));
  books[0] = { name: 'Génesis', chapters: [new Array(31).fill('v'), new Array(25).fill('v')] };
  books[18] = { name: 'Salmos', chapters: new Array(23).fill(null).map(() => new Array(6).fill('v')) };

  assert.deepEqual(
    JSON.parse(JSON.stringify(utils.parsePassageReference('Gn 1:28-2:3', books))),
    { bookIdx: 0, chapter: 1, verse: 28, endChapter: 2, endVerse: 3, wholeChapter: false }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(utils.parsePassageReference('Génesis 1:5-10', books))),
    { bookIdx: 0, chapter: 1, verse: 5, endChapter: 1, endVerse: 10, wholeChapter: false }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(utils.parsePassageReference('Sl 23', books))),
    { bookIdx: 18, chapter: 23, verse: 1, endChapter: 23, endVerse: 6, wholeChapter: true }
  );
  assert.equal(utils.parsePassageReference('Gn 2:10-1:5', books), null);
});

test('parses multiple passage ranges and deduplicates overlapping verse nodes', () => {
  const utils = loadUtils();
  const books = new Array(45).fill(null).map(() => ({ name: 'Outro', chapters: [['v']] }));
  books[0] = { name: 'Génesis', chapters: [new Array(31).fill('v'), new Array(25).fill('v')] };
  books[44] = { name: 'Romanos', chapters: new Array(8).fill(null).map(() => new Array(39).fill('v')) };

  const list = utils.parseMultiplePassages('Gn 1:1-3; Gn 1:2-4; Rm 8:28-29', books);
  assert.equal(list.length, 3);

  const nodes = utils.expandPassagesToNodes(list, books);
  // Gn 1:1-3 + Gn 1:2-4 => Gn 1:1,2,3,4 (4 unique) + Rm 8:28,29 (2) => 6 nodes total
  assert.equal(nodes.length, 6);
  assert.deepEqual(
    Array.from(nodes, n => `${n.bookIdx}:${n.chapter}:${n.verse}`),
    ['0:1:1', '0:1:2', '0:1:3', '0:1:4', '44:8:28', '44:8:29']
  );
});
