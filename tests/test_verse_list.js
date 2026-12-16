'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const books = JSON.parse(fs.readFileSync(path.join(root, 'data/bible_pt.json'), 'utf8'));
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'src/js/verse-list.js'), 'utf8'), { window });
const generate = (input) => window.VerseList.generate(input, books);

test('expands single verses, ranges and deduplicates overlaps', () => {
  assert.equal(generate('João 3:16-18; João 3:17'), 'João 3:16\nJoão 3:17\nJoão 3:18');
});

test('expands chapters and chapter ranges using actual verse counts', () => {
  const psalm = generate('Salmos 23').split('\n');
  assert.equal(psalm.length, 6);
  assert.equal(psalm[0], 'Salmos 23:1');
  assert.equal(psalm[5], 'Salmos 23:6');
  const genesis = generate('Génesis 1-2').split('\n');
  assert.equal(genesis.length, 31 + 25);
  assert.equal(genesis[30], 'Gênesis 1:31');
  assert.equal(genesis[31], 'Gênesis 2:1');
  assert.equal(genesis.at(-1), 'Gênesis 2:25');
});

test('expands verse ranges across chapters and rejects invalid input', () => {
  assert.equal(generate('João 3:35-4:2'), 'João 3:35\nJoão 3:36\nJoão 4:1\nJoão 4:2');
  for (const input of ['João 3:99', 'João 4-3', 'João 3:18-16', 'Inexistente 1', 'João 3;']) {
    assert.throws(() => generate(input));
  }
});
