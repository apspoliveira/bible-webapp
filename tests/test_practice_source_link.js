const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const storage = new Map();
const window = {
  BIBLE_PT: [{ name: 'João', chapters: [['um', 'dois', 'três']]}],
  __BIBLIA_SHELL__: true,
  top: { __BIBLIA_SHELL__: true },
  open: () => ({ focus() {} }),
};
window.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};

vm.runInNewContext(
  fs.readFileSync('src/js/free-practice-link.js', 'utf8'),
  { window, localStorage: window.localStorage, location: { protocol: 'http:' } },
);

const link = window.FreePracticeLink;
const passages = [{ bookIdx: 0, chapter: 1, verseStart: 1, verseEnd: 2 }];
assert.deepEqual(Array.from(link.verseKeys(passages)), ['0.1.1', '0.1.2']);
assert.equal(link.openPassages(passages, 'Livro', { collection: 'literature', id: 'book-1' }), true);
const imported = link.take();
assert.deepEqual(Array.from(imported.origin.references), ['0.1.1', '0.1.2']);
assert.equal(imported.origin.collection, 'literature');
assert.equal(imported.origin.id, 'book-1');
