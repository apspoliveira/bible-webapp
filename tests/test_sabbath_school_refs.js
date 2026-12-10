'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi() {
  const window = {};
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'sabbath-school-refs.js'), 'utf8'),
    { window },
    { filename: 'sabbath-school-refs.js' }
  );
  return window.SabbathSchoolRefs;
}

function loadBible() {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'data', 'bible_pt.js'), 'utf8'), { window });
  return window.BIBLE_PT;
}

const api = loadApi();
const bible = loadBible();
const verseCount = (book, chapter) => {
  const b = bible[book];
  const c = b && b.chapters[chapter - 1];
  return c ? c.length : 0;
};
const plain = (list) => JSON.parse(JSON.stringify(list));

test('the OSIS table covers the 66 books in BIBLE_PT order', () => {
  assert.equal(api.OSIS.length, 66);
  assert.equal(api.COMMENTARY_IDS.length, 66);
  assert.equal(bible.length, 66);
  assert.equal(api.bookIndex('Gen'), 0);
  assert.equal(api.bookIndex('amos'), 29);
  assert.equal(api.bookIndex('Rev'), 65);
  assert.equal(api.bookIndex('Psa'), 18);
  assert.equal(api.bookIndex('Nope'), -1);
});

test('parses the week reading of lesson 11 (2026-04)', () => {
  const attr = '2Pet25,Judg44-Judg416,1Kgs1821,1Kgs1838-1Kgs1839,Isa591-Isa594,Neh930,Rev11-Rev13';
  const label = 'II Pedro 2:5; Juízes 4:4-16; I Reis 18:21, 38 e 39; Isaías 59:1-4; Neemias 9:30; Apocalipse 1:1-3';
  assert.deepEqual(plain(api.parseVerseAttr(attr, verseCount, label)), [
    { bookIdx: 60, chapter: 2, verseStart: 5, chapterEnd: 2, verseEnd: 5 },
    { bookIdx: 6, chapter: 4, verseStart: 4, chapterEnd: 4, verseEnd: 16 },
    { bookIdx: 10, chapter: 18, verseStart: 21, chapterEnd: 18, verseEnd: 21 },
    { bookIdx: 10, chapter: 18, verseStart: 38, chapterEnd: 18, verseEnd: 39 },
    { bookIdx: 22, chapter: 59, verseStart: 1, chapterEnd: 59, verseEnd: 4 },
    { bookIdx: 15, chapter: 9, verseStart: 30, chapterEnd: 9, verseEnd: 30 },
    { bookIdx: 65, chapter: 1, verseStart: 1, chapterEnd: 1, verseEnd: 3 }
  ]);
});

test('settles ambiguous digits with the label, then with the previous chapter', () => {
  // Gen111 is both Génesis 1:11 and 11:1.
  assert.deepEqual(plain(api.parseVerseAttr('Gen111', verseCount, 'Génesis 11:1')),
    [{ bookIdx: 0, chapter: 11, verseStart: 1, chapterEnd: 11, verseEnd: 1 }]);
  assert.deepEqual(plain(api.parseVerseAttr('Gen111', verseCount, 'Génesis 1:11')),
    [{ bookIdx: 0, chapter: 1, verseStart: 11, chapterEnd: 1, verseEnd: 11 }]);
  // Psalm 119:1 is the only valid reading of Ps1191.
  assert.equal(api.parseVerseAttr('Ps1191', verseCount, '')[0].chapter, 119);
  // A range end prefers the start chapter (Judg416 after Judg44).
  assert.equal(api.parseVerseAttr('Judg44-Judg416', verseCount, '')[0].verseEnd, 16);
});

test('handles cross-chapter ranges, whole chapters and junk', () => {
  assert.deepEqual(plain(api.parseVerseAttr('Gen65-Gen72', verseCount, 'Génesis 6:5–7:2')),
    [{ bookIdx: 0, chapter: 6, verseStart: 5, chapterEnd: 7, verseEnd: 2 }]);
  assert.deepEqual(plain(api.parseVerseAttr('Ps23', verseCount, 'Salmo 23')),
    [{ bookIdx: 18, chapter: 23, verseStart: 1, chapterEnd: 23, verseEnd: 6 }]);
  assert.deepEqual(plain(api.parseVerseAttr('Foo12,,Amos37', verseCount, '')),
    [{ bookIdx: 29, chapter: 3, verseStart: 7, chapterEnd: 3, verseEnd: 7 }]);
});

test('formats passages and keys', () => {
  const names = bible.map((b) => b.name);
  assert.equal(api.formatPassage({ bookIdx: 29, chapter: 3, verseStart: 7, chapterEnd: 3, verseEnd: 7 }, names), 'Amós 3:7');
  assert.equal(api.formatPassage({ bookIdx: 6, chapter: 4, verseStart: 4, chapterEnd: 4, verseEnd: 16 }, names), 'Juízes 4:4-16');
  assert.equal(api.formatPassage({ bookIdx: 0, chapter: 6, verseStart: 5, chapterEnd: 7, verseEnd: 2 }, names), 'Gênesis 6:5–7:2');
  assert.equal(api.passageKey({ bookIdx: 0, chapter: 6, verseStart: 5, chapterEnd: 7, verseEnd: 2 }), '0.6.5.7.2');
});

test('finds the current quarterly/lesson and weekday labels', () => {
  const lessons = [
    { id: '10', start_date: '28/11/2026', end_date: '04/12/2026' },
    { id: '11', start_date: '05/12/2026', end_date: '11/12/2026' },
    { id: '12', start_date: '12/12/2026', end_date: '18/12/2026' }
  ];
  assert.equal(api.findCurrent(lessons, new Date(2026, 11, 10, 15)).id, '11');
  assert.equal(api.findCurrent(lessons, new Date(2026, 11, 12)).id, '12');
  assert.equal(api.findCurrent(lessons, new Date(2027, 0, 5)).id, '12');
  assert.equal(api.findCurrent(lessons, new Date(2026, 0, 1)).id, '10');
  assert.equal(api.weekdayLabel('05/12/2026'), 'Sábado');
  assert.equal(api.weekdayLabel('11/12/2026'), 'Sexta');
  assert.equal(api.sameDay('10/12/2026', new Date(2026, 11, 10, 23)), true);
  assert.equal(api.parseDate('2026-12-10'), null);
});
