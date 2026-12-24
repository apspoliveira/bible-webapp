const test = require('node:test');
const assert = require('node:assert');
const { clean } = require('../src/js/study-page-numbers.js');

test('page numbers leave the text, lines keep their place', () => {
  const book = clean({ lines: [
    'Página do PDF 10', 'Capítulo 1', 'as Minhas veredas [10] serão exaltadas.', '6',
    'Página do PDF 11', 'O Propósito de Deus 7', 'Em 1844 havia 12 homens (Sl 25:2[1]).', 'vs. 25[24] e João 3:16',
    'Página do PDF 12', 'O Propósito de Deus 9', 'O Preparo . . . . . . . . 11 Capítulo 3 . . . . . . . . 16', 'iv'
  ] });
  assert.deepStrictEqual(book.lines, [
    'Página do PDF 10', 'Capítulo 1', 'as Minhas veredas serão exaltadas.', '',
    'Página do PDF 11', '', 'Em 1844 havia 12 homens (Sl 25:2[1]).', 'vs. 25[24] e João 3:16',
    'Página do PDF 12', '', 'O Preparo\nCapítulo 3', ''
  ]);
});

test('a number alone stays in a text that has no pages', () => {
  assert.deepStrictEqual(clean({ lines: ['1844', 'ano 1'] }).lines, ['1844', 'ano 1']);
});

test('what is left of a leader in a table of contents goes too', () => {
  const book = clean({ lines: ['Em Antioquia . 110 Capítulo 17 — Arautos . . . . . . 118 Capítulo 20 — A Cruz xvi . . . . . . 142'] });
  assert.deepStrictEqual(book.lines, ['Em Antioquia\nCapítulo 17 — Arautos\nCapítulo 20 — A Cruz']);
});

test('spaces left inside curly quotes are closed', () => {
  assert.deepStrictEqual(clean({ lines: ['aos “ principados”, serão. ” “E lhes'] }).lines, ['aos “principados”, serão.” “E lhes']);
});
