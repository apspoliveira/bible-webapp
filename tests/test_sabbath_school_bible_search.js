'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load(file, window) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { window }, { filename: file });
}

const window = {};
load('src/js/sabbath-school-bible-search.js', window);
load('data/bible_pt.js', window);
const api = window.SabbathBibleSearch;
const index = api.buildIndex(window.BIBLE_PT);

const GEN = 0, LUKE = 41, HEB = 57, PET1 = 59, PET2 = 60;
const key = (r) => [r.bookIdx, r.chapter, r.verse].join('.');

test('tokens fold accents, drop stop words and stem', () => {
  const t = api.tokens('As águas do Dilúvio cobriram a Terra');
  assert.ok(!t.includes('as') && !t.includes('do'));
  assert.equal(api.stem(api.fold('Dilúvio')), api.stem(api.fold('diluvio')));
  assert.equal(api.stem('pregadores'), api.stem('pregador'));
});

test('the index covers every verse of BIBLE_PT', () => {
  const verses = window.BIBLE_PT.reduce((n, b) => n + b.chapters.reduce((m, c) => m + c.length, 0), 0);
  assert.equal(index.n, verses);
  assert.ok(index.byKey[[GEN, 6, 9].join('.')] !== undefined);
});

test('a paragraph about Noah finds the New Testament texts about Noah', () => {
  const text = 'No tempo de Noé, os habitantes da Terra eram perversos. Noé, pregador da justiça, ' +
    'preparou a arca pela fé, e poucas pessoas se salvaram pela água do Dilúvio.';
  const out = api.searchParagraph(index, text, { cited: [[GEN, 6, 5]], limit: 10 });
  const books = out.results.map((r) => r.bookIdx);
  assert.ok(out.results.length > 0 && out.results.length <= 10);
  assert.ok(books.some((b) => b === HEB || b === PET1 || b === PET2 || b === LUKE),
    'expected Heb 11:7, 1 Pe 3:20, 2 Pe 2:5 or Lc 17:27, got ' + out.results.map(key).join(' '));
  out.results.forEach((r) => assert.equal(typeof r.sentenceIndex, 'number'));
});

test('excluded verses are never returned and TSK candidates carry their reason', () => {
  // TSK_REFS[book][chapter - 1][verse - 1] = [[book, chapter, from, to]]
  const tsk = [];
  tsk[GEN] = [];
  tsk[GEN][5] = [];
  tsk[GEN][5][8] = [[HEB, 11, 7, 7], [PET1, 3, 20, 20]];
  const exclude = { [[PET1, 3, 20].join('.')]: 1 };
  const out = api.search(index, 'Noé era homem justo e andava com Deus; pela fé preparou a arca', {
    cited: [[GEN, 6, 9]], tsk, exclude, limit: 20
  });
  assert.ok(!out.results.some((r) => key(r) === [PET1, 3, 20].join('.')));
  const heb = out.results.find((r) => key(r) === [HEB, 11, 7].join('.'));
  assert.ok(heb, 'Heb 11:7 should be proposed through the TSK of Gen 6:9');
  assert.ok(heb.reasons.some((w) => /^tsk:/.test(w)));
});

test('highlight escapes HTML and marks the matching words', () => {
  const html = api.highlight('<b>Noé</b> e a arca', [api.stem('noe')]);
  assert.ok(html.includes('&lt;b&gt;'));
  assert.ok(html.includes('<mark>Noé</mark>'));
  assert.ok(!html.includes('<mark>a</mark>'));
});

test('fuse merges ranked lists, drops cited verses and keeps one verse per neighbourhood', () => {
  const out = api.fuse([
    { weight: 1, keys: ['42.3.16', '44.6.23', '44.6.22'] },
    { weight: 1, keys: ['44.6.23', '61.4.9'] },
    { weight: 0, keys: ['1.1.1'] }
  ], { '42.3.16': 1 }, 6);
  // 44.6.23 is in both lists; 44.6.22 shares its neighbourhood; 42.3.16 is cited; weight 0 ignored
  assert.deepEqual(Array.from(out), ['44.6.23', '61.4.9']);
  assert.equal(api.fuse([{ weight: 1, keys: ['1.1.1', '2.1.1', '3.1.1'] }], {}, 2).length, 2);
});
