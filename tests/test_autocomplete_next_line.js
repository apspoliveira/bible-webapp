'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'autocomplete.js'), 'utf8'), { window }, { filename: 'autocomplete.js' });
const AC = window.BibleAutocomplete;
const BIBLE = [{ name: 'Gênesis', chapters: [['No princípio criou Deus.', 'E a terra era sem forma.']] }];

test('a finished line moves on to the end of the next unfinished reference line', () => {
  const text = 'Gênesis 1:1 No princípio criou Deus.\nGênesis 1:2 \nGênesis 1:1 ';
  assert.equal(AC.nextOpenLineOffset(text, 0, BIBLE, true), text.indexOf('\n') + 1 + 'Gênesis 1:2 '.length);
});

test('lines already written in full and lines without a reference are skipped', () => {
  const text = 'Gênesis 1:1 No princípio criou Deus.\nnota\nGênesis 1:2 E a terra era sem forma.\nGênesis 1:1 No';
  assert.equal(AC.nextOpenLineOffset(text, 0, BIBLE, true), text.length);
});

test('nothing left to do gives -1', () => {
  assert.equal(AC.nextOpenLineOffset('Gênesis 1:1 No princípio criou Deus.', 0, BIBLE, true), -1);
});
