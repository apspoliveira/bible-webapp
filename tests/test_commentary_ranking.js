'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi() {
  const window = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'commentary-ranking-data.js'), 'utf8'),
    { window },
    { filename: 'commentary-ranking-data.js' }
  );
  return window.CommentaryRankingData;
}

test('ranks by comment word count and uses canonical order for ties', () => {
  const api = loadApi();
  const bible = [
    { name: 'Génesis' },
    { name: 'João' }
  ];
  const rows = api.prepare({
    version: 1,
    metric: 'whitespace-word-count',
    verses: [
      { book: 'john', chapter: 3, verse: 16, words: 80, comments: 1 },
      { book: 'genesis', chapter: 1, verse: 1, words: 80, comments: 1 },
      { book: 'john', chapter: 2, verse: 1, words: 80, comments: 2 },
      { book: 'genesis', chapter: 2, verse: 3, words: 120, comments: 2 }
    ]
  }, bible, ['genesis', 'john']);

  assert.deepEqual(rows.map(row => [row.rank, row.reference, row.words]), [
    [1, 'Génesis 2:3', 120],
    [2, 'João 2:1', 80],
    [3, 'Génesis 1:1', 80],
    [4, 'João 3:16', 80]
  ]);
});

test('filters by book and searches references without accent sensitivity', () => {
  const api = loadApi();
  const bible = [{ name: 'Génesis' }, { name: 'João' }];
  const rows = api.prepare({
    version: 1,
    metric: 'whitespace-word-count',
    verses: [
      { book: 'genesis', chapter: 1, verse: 1, words: 12, comments: 1 },
      { book: 'john', chapter: 3, verse: 16, words: 9, comments: 1 }
    ]
  }, bible, ['genesis', 'john']);

  assert.equal(api.filter(rows, 'john', '3', 'joao 3:16').length, 1);
  assert.equal(api.filter(rows, 'john', '2', '').length, 0);
  assert.equal(api.filter(rows, 'genesis', 'all', 'joao').length, 0);
});
