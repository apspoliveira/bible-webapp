'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildIndex } = require('./build-reference-index.cjs');

const bible = [{ name: 'João', chapters: [['um', 'dois']] }];
const catalogue = [
  { id: 'b', title: 'Segundo', collection: 'prophecy' },
  { id: 'a', title: 'Primeiro', collection: 'prophecy' },
  { id: 'other', title: 'Outro', collection: 'magazine' },
];
const data = {
  a: { version: 1, id: 'a', lines: ['a', 'b'], references: { '0.1.1': [1], '0.1.2': [] } },
  b: { version: 1, id: 'b', lines: ['c'], references: { '0.1.1': [0] } },
};

test('indexes every occurrence with stable book mapping and excludes other collections', () => {
  const result = buildIndex(catalogue, bible, (item) => data[item.id]);
  assert.deepEqual(result.books.map((book) => book.id), ['a', 'b']);
  assert.deepEqual(result.references['0.1.1'], [[0, 1], [1, 0]]);
  assert.equal(result.references['0.1.2'], undefined);
});

test('rejects invalid source lines and duplicate catalogue identities', () => {
  assert.throws(() => buildIndex(catalogue, bible, () => ({
    version: 1, id: 'a', lines: ['a'], references: { '0.1.1': [1] },
  })), /linha inválida/i);
  assert.throws(() => buildIndex([catalogue[1], catalogue[1]], bible, (item) => data[item.id]), /duplicada/);
});
