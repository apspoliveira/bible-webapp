'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function setup() {
  const window = {};
  const context = vm.createContext({ window });
  for (const file of ['data/highlight_words.js', 'highlight.js', 'highlight-ranking-data.js']) {
    const targetPath = file.startsWith('data/')
      ? path.join(__dirname, '..', file)
      : path.join(__dirname, '..', 'src', 'js', file);
    vm.runInContext(fs.readFileSync(targetPath, 'utf8'), context, { filename: file });
  }
  return window;
}

test('ranks every verse by the exact colored word spans and keeps zero-match verses', () => {
  const window = setup();
  const books = [
    { name: 'Génesis', chapters: [['Cristo é o Filho de Deus.', 'Sem destaque.']] },
    { name: 'João', chapters: [['Deus é amor.']] }
  ];

  const result = window.HighlightRankingData.buildRecords(books, window.BibleHighlight);

  assert.equal(result.records.length, 3);
  assert.equal(result.totalColoredWords, 6);
  assert.equal(result.totalDivineOccurrences, 3);
  assert.equal(result.totalScore, 9);
  assert.deepEqual(Array.from(result.records, record => [record.rank, record.reference, record.coloredWords]), [
    [1, 'Génesis 1:1', 4],
    [2, 'João 1:1', 2],
    [3, 'Génesis 1:2', 0]
  ]);
});

test('gives extra weight to divine terms, including uncolored words, but requires capitalized Espírito', () => {
  const books = [{
    name: 'Génesis',
    chapters: [['Jesus Cristo', 'colorida', 'Espírito espírito', 'espírito']]
  }];
  const highlighter = {
    computeSpans(words) {
      return words.map(word => word === 'colorida' ? 'highlight' : null);
    }
  };

  const result = setup().HighlightRankingData.buildRecords(books, highlighter);

  assert.equal(result.totalColoredWords, 1);
  assert.equal(result.totalDivineOccurrences, 3);
  assert.equal(result.totalScore, 4);
  assert.deepEqual(Array.from(result.records, record => [
    record.reference, record.coloredWords, record.divineTerms.length, record.score
  ]), [
    ['Génesis 1:1', 0, 2, 2],
    ['Génesis 1:2', 1, 0, 1],
    ['Génesis 1:3', 0, 1, 1],
    ['Génesis 1:4', 0, 0, 0]
  ]);
});

test('filters by book and chapter while keeping accent-insensitive reference search', () => {
  const window = setup();
  const books = [
    { name: 'Génesis', chapters: [['Deus.'], ['Cristo.']] },
    { name: 'João', chapters: [['amor.']] }
  ];
  const records = window.HighlightRankingData.buildRecords(books, window.BibleHighlight).records;

  assert.equal(window.HighlightRankingData.filterRecords(records, '0', '2', 'genesis 2:1').length, 1);
  assert.equal(window.HighlightRankingData.filterRecords(records, '0', '1', 'joao').length, 0);
});
