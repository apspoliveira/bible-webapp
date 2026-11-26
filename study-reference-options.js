(function (root) {
  'use strict';

  function build(references, bible, lineCount) {
    var tree = Object.create(null);
    Object.keys(references).forEach(function (key) {
      var match = /^(\d+)\.(\d+)\.(\d+)$/.exec(key);
      var lines = references[key];
      if (!match || !Array.isArray(lines)) throw new Error('Índice de referências inválido.');
      var book = Number(match[1]), chapter = Number(match[2]), verse = Number(match[3]);
      var bibleBook = bible[book];
      var bibleChapter = bibleBook && bibleBook.chapters[chapter - 1];
      if ([book, chapter, verse].join('.') !== key || !bibleChapter || verse < 1 || verse > bibleChapter.length) {
        throw new Error('Referência bíblica inválida no índice: ' + key);
      }
      if (lines.some(function (line) { return !Number.isInteger(line) || line < 0 || line >= lineCount; })) {
        throw new Error('Linha inválida no índice de referências: ' + key);
      }
      if (!lines.length) return;
      if (!tree[book]) tree[book] = Object.create(null);
      if (!tree[book][chapter]) tree[book][chapter] = [];
      tree[book][chapter].push(verse);
    });
    Object.keys(tree).forEach(function (book) {
      Object.keys(tree[book]).forEach(function (chapter) {
        tree[book][chapter].sort(function (a, b) { return a - b; });
      });
    });
    return tree;
  }

  function buildMany(books, bible) {
    var union = Object.create(null);
    books.forEach(function (book) {
      var tree = build(book.references, bible, book.lines.length);
      Object.keys(tree).forEach(function (bookIndex) {
        if (!union[bookIndex]) union[bookIndex] = Object.create(null);
        Object.keys(tree[bookIndex]).forEach(function (chapter) {
          var verses = union[bookIndex][chapter] || [];
          tree[bookIndex][chapter].forEach(function (verse) {
            if (verses.indexOf(verse) === -1) verses.push(verse);
          });
          verses.sort(function (a, b) { return a - b; });
          union[bookIndex][chapter] = verses;
        });
      });
    });
    return union;
  }

  root.StudyReferenceOptions = { build: build, buildMany: buildMany };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StudyReferenceOptions;
})(typeof window !== 'undefined' ? window : globalThis);
