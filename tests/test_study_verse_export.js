'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { collect, format } = require('../src/js/study-verse-export.js');

test('exports every matching occurrence in catalog order, with context and provenance', async () => {
  const items = [
    { id: 'one', title: 'One', exportCollection: 'Livros de estudo', exportCollectionParam: '' },
    { id: 'two', title: 'Two', exportCollection: 'Revistas', exportCollectionParam: 'magazine' },
  ];
  const docs = {
    one: { id: 'one', title: 'One', language: 'eng', lines: ['before', 'match one', 'after'],
      sections: [{ title: 'Chapter', start: 0 }], references: { '0.1.1': [1] } },
    two: { id: 'two', title: 'Two', language: 'por', lines: ['match two', 'another'],
      sections: [{ title: 'Article', start: 0 }], references: { '0.1.1': [0, 1] },
      ocr: { emptyPages: [3] } },
  };
  const progress = [];
  const results = await collect(items, '0.1.1', async (item) => {
    if (item.id === 'one') await new Promise((resolve) => setTimeout(resolve, 10));
    return docs[item.id];
  }, (source, line) => ({ section: 0, lines: source.id === 'one' ? [0, line, 2] : [line] }),
  (completed, total) => progress.push([completed, total]));
  assert.deepEqual(results.map((item) => item.title), ['One', 'Two', 'Two']);
  const text = format('Gênesis 1:1', results, 'http://localhost:8791/');
  assert.match(text, /Ocorrências: 3/);
  assert.match(text, /before\n\nmatch one\n\nafter/);
  assert.match(text, /Coleção: Revistas/);
  assert.match(text, /collection=magazine&studyBook=two&sourceLine=0/);
  assert.match(text, /Páginas sem texto extraído: 3/);
  assert.deepEqual(progress.at(-1), [2, 2]);
});

test('fails rather than presenting a partial export when a source cannot be loaded', async () => {
  await assert.rejects(collect([{ id: 'bad', title: 'Livro indisponível' }], '0.1.1',
    async () => { throw new Error('HTTP 404'); }, () => ({}), () => {}),
  /Livro indisponível.*HTTP 404/);
});

test('reports an empty result without inventing matches', async () => {
  const source = { references: {}, sections: [], lines: [] };
  const results = await collect([{ id: 'none', title: 'None' }], '0.1.1', async () => source, () => {
    throw new Error('No match should be inspected');
  }, () => {});
  assert.deepEqual(results, []);
  assert.match(format('Gênesis 1:1', results, 'http://localhost/'), /Ocorrências: 0/);
});

test('exports a chapter once per source line with all matched verses', async () => {
  const source = {
    id: 'one', title: 'One', lines: ['first', 'second', 'third'],
    sections: [{ title: 'Section', start: 0 }],
    references: { '0.1.1': [2, 0, 0], '0.1.2': [0, 1], '0.2.1': [2], '1.1.1': [2] }
  };
  const results = await collect(
    [{ id: 'one', title: 'One', exportCollection: 'Livros de estudo' }],
    ['0.1.1', '0.1.2', '0.1.3'], async () => source,
    (_, line) => ({ section: 0, lines: [line] }), () => {}
  );
  assert.deepEqual(results.map(({ line, verses }) => ({ line, verses })), [
    { line: 0, verses: [1, 2] }, { line: 1, verses: [2] }, { line: 2, verses: [1] }
  ]);
  const text = format('Gênesis 1', results, 'http://localhost/', true);
  assert.match(text, /Referências reconhecidas: Gênesis 1\n/);
  assert.match(text, /Versículos reconhecidos: 1, 2/);
  assert.match(text, /Ocorrências: 3/);
  assert.match(text, /Menções apenas ao capítulo, sem versículo, não são indexadas/);
});
