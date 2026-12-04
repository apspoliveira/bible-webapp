'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi() {
  const window = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'prophecy-references.js'), 'utf8'),
    { window },
    { filename: 'prophecy-references.js' }
  );
  return window.ProphecyReferences;
}

function formatReference(bookIdx, chapter, verse) {
  return [bookIdx, chapter, verse].join('.');
}

test('follows nearby explicit Bible citations through the selected books and depth', () => {
  const api = loadApi();
  const books = [
    {
      id: 'egw-one',
      title: 'Livro Um',
      lines: ['Gênesis 1:1.', 'João 3:16.', 'Texto sem citação.'],
      sections: [{ title: 'Capítulo 1', start: 0 }],
      references: { '0.1.1': [0], '42.3.16': [1] }
    },
    {
      id: 'egw-two',
      title: 'Livro Dois',
      lines: [
        'Gênesis 1:1.',
        'João 3:16.',
        'Texto da primeira passagem.',
        'Texto de contexto.',
        'Texto de contexto.',
        'Texto de contexto.',
        'João 3:16.',
        'Texto de contexto.',
        'Texto de contexto.',
        'Romanos 8:28.'
      ],
      sections: [{ title: 'Capítulo 2', start: 0 }],
      references: { '0.1.1': [0], '42.3.16': [1, 6], '44.8.28': [9] }
    }
  ];

  const result = api.collect(
    [{ bookIdx: 0, chapter: 1, verse: 1 }],
    2,
    20,
    books,
    formatReference
  );

  assert.deepEqual(
    JSON.parse(JSON.stringify(result.references.map(item => [item.reference, item.depth]))),
    [['42.3.16', 1], ['44.8.28', 2]]
  );
  assert.equal(result.references[0].evidence[0].bookTitle, 'Livro Um');
  assert.equal(result.references[0].evidence[0].sectionTitle, 'Capítulo 1');
  assert.equal(result.references[0].evidence[0].excerpt, 'Gênesis 1:1. João 3:16. Texto sem citação.');
  assert.equal(result.references[0].evidenceCount, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(result.references[0].sources)), ['0.1.1']);
  assert.equal(result.maxDepthReached, 2);
  assert.equal(result.truncated, false);
});

test('honors the unique-reference limit and excludes the starting verses', () => {
  const api = loadApi();
  const book = {
    id: 'egw-one',
    title: 'Livro Um',
    lines: ['Gênesis 1:1; João 3:16; Romanos 8:28.'],
    sections: [{ title: 'Capítulo 1', start: 0 }],
    references: { '0.1.1': [0], '42.3.16': [0], '44.8.28': [0] }
  };

  const result = api.collect(
    [{ bookIdx: 0, chapter: 1, verse: 1 }],
    1,
    1,
    [book],
    formatReference
  );

  assert.deepEqual(
    JSON.parse(JSON.stringify(result.references.map(item => item.reference))),
    ['42.3.16']
  );
  assert.equal(result.truncated, true);
});

test('does not associate citations across section boundaries', () => {
  const api = loadApi();
  const book = {
    id: 'egw-one',
    title: 'Livro Um',
    lines: ['Gênesis 1:1.', 'Texto na primeira secção.', 'Início da segunda secção.', 'João 3:16.'],
    sections: [{ title: 'Secção 1', start: 0 }, { title: 'Secção 2', start: 2 }],
    references: { '0.1.1': [0], '42.3.16': [3] }
  };

  const result = api.collect(
    [{ bookIdx: 0, chapter: 1, verse: 1 }],
    1,
    20,
    [book],
    formatReference
  );

  assert.deepEqual(JSON.parse(JSON.stringify(result.references)), []);
});
