'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi() {
  const window = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'daily-crossrefs-data.js'), 'utf8'),
    { window },
    { filename: 'daily-crossrefs-data.js' }
  );
  return window.DailyCrossrefsData;
}

test('builds a complete source-verse catalogue and formats target ranges', () => {
  const api = loadApi();
  const books = [
    { name: 'Génesis', chapters: [['Texto de origem', 'Outro versículo']] },
    { name: 'João', chapters: [['Texto relacionado', 'Mais texto']] }
  ];
  const refs = [
    [
      [[[1, 1, 1, 1], [1, 1, 1, 2]], [], [[0, 1, 1, 1]]],
      [[], [[0, 1, 1, 2]]]
    ]
  ];

  const result = api.buildRecords(books, refs);
  assert.equal(result.records.length, 3);
  assert.equal(result.totalLinks, 4);
  assert.deepEqual(Array.from(result.records[0].targets), ['João 1:1', 'João 1:1-2']);
  assert.equal(result.records[0].text, 'Texto de origem');
});

test('filters by source book and matches target references without accent sensitivity', () => {
  const api = loadApi();
  const books = [
    { name: 'Génesis', chapters: [['Texto'], ['Outro texto']] },
    { name: 'João', chapters: [['Texto']] }
  ];
  const records = api.buildRecords(books, [
    [[[[1, 1, 1, 1]]], [[[1, 1, 1, 1]]]],
    [[[[0, 1, 1, 1]]]]
  ]).records;

  assert.equal(api.filterRecords(records, 'all', 'all', 'genesis').length, 3);
  assert.equal(api.filterRecords(records, '0', '1', 'joao').length, 1);
  assert.equal(api.filterRecords(records, '0', '2', '').length, 1);
  assert.equal(api.filterRecords(records, '0', '2', '')[0].reference, 'Génesis 2:1');
  assert.equal(api.filterRecords(records, '1', '1', 'genesis').length, 1);
});
