'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function load() {
  const store = {};
  const opened = [];
  const window = {
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; }
    },
    open: (url, name) => { opened.push([url, name]); return { focus() {} }; },
    alert() {}
  };
  const context = { window, localStorage: window.localStorage, location: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'data', 'bible_pt.js'), 'utf8'), context);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'free-practice-link.js'), 'utf8'), context);
  return { api: window.FreePracticeLink, opened, store, bible: window.BIBLE_PT };
}

test('verseLines expands ranges and whole chapters, one verse per line, without repeats', () => {
  const { api, bible } = load();
  const gen = bible[0].name;
  const lines = api.verseLines([
    { bookIdx: 0, chapter: 6, verseStart: 9, chapterEnd: 6, verseEnd: 11 },
    { bookIdx: 0, chapter: 6, verseStart: 10, chapterEnd: 6, verseEnd: 10 },
    { bookIdx: 18, chapter: 23, verseStart: 1, chapterEnd: 23, verseEnd: 99 }
  ]);
  assert.deepEqual([...lines.slice(0, 3)], [gen + ' 6:9', gen + ' 6:10', gen + ' 6:11']);
  assert.equal(lines.length, 3 + bible[18].chapters[22].length);
});

test('verseLines follows a passage across chapters', () => {
  const { api, bible } = load();
  const lines = api.verseLines([{ bookIdx: 6, chapter: 4, verseStart: 23, chapterEnd: 5, verseEnd: 2 }]);
  const n = bible[6].chapters[3].length;
  assert.equal(lines.length, n - 22 + 2);
  assert.equal(lines[lines.length - 1], bible[6].name + ' 5:2');
});

test('open hands the list over once, through localStorage', () => {
  const { api, opened } = load();
  assert.equal(api.openPassages([{ bookIdx: 57, chapter: 11, verseStart: 7, chapterEnd: 11, verseEnd: 7 }], 'Lição 11'), true);
  assert.deepEqual(opened.map((x) => [...x]), [['index.html?freePractice=import', 'biblePractice']]);
  const data = api.take();
  assert.equal(data.tab, 'Lição 11');
  assert.deepEqual([...data.lines], ['Hebreus 11:7']);
  assert.equal(api.take(), null);
  assert.equal(api.open([], 'x'), false);
});

test('missingLines skips references already practised, with or without the verse written', () => {
  const { api } = load();
  const text = 'Gênesis 6:9 Estas são as gerações de Noé\nHebreus 11:7 \n\nnota solta';
  assert.deepEqual([...api.missingLines(text, ['Gênesis 6:9', 'Gênesis 6:10', 'Hebreus 11:7'])], ['Gênesis 6:10']);
});
