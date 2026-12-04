window.DailyCrossrefsData = (function () {
  'use strict';

  function normalize(value) {
    return String(value || '').toLocaleLowerCase('pt')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function formatReference(book, chapter, verseStart, verseEnd) {
    return book + ' ' + chapter + ':' + verseStart +
      (verseEnd > verseStart ? '-' + verseEnd : '');
  }

  function buildRecords(books, refs) {
    if (!Array.isArray(books) || !Array.isArray(refs) || !refs.length) {
      throw new Error('Os dados da Bíblia e das referências TSK não estão disponíveis.');
    }

    var records = [];
    var totalLinks = 0;
    for (var bookIdx = 0; bookIdx < refs.length; bookIdx++) {
      var bookRefs = refs[bookIdx] || [];
      var book = books[bookIdx];
      if (!book) continue;

      for (var chapterIdx = 0; chapterIdx < bookRefs.length; chapterIdx++) {
        var chapterRefs = bookRefs[chapterIdx] || [];
        for (var verseIdx = 0; verseIdx < chapterRefs.length; verseIdx++) {
          var verseRefs = chapterRefs[verseIdx];
          if (!Array.isArray(verseRefs) || !verseRefs.length) continue;

          var sourceReference = formatReference(book.name, chapterIdx + 1, verseIdx + 1, verseIdx + 1);
          var targets = [];
          for (var i = 0; i < verseRefs.length; i++) {
            var target = verseRefs[i];
            var targetBook = target && books[target[0]];
            if (!targetBook || target.length < 4) {
              throw new Error('Foi encontrada uma referência TSK inválida na origem ' + sourceReference + '.');
            }
            targets.push(formatReference(targetBook.name, target[1], target[2], target[3]));
          }

          totalLinks += targets.length;
          var key = bookIdx + '.' + (chapterIdx + 1) + '.' + (verseIdx + 1);
          records.push({
            key: key,
            bookIdx: bookIdx,
            chapter: chapterIdx + 1,
            verse: verseIdx + 1,
            reference: sourceReference,
            text: book.chapters[chapterIdx] && book.chapters[chapterIdx][verseIdx] || '',
            targets: targets,
            searchText: normalize(sourceReference + ' ' + targets.join(' '))
          });
        }
      }
    }

    return { records: records, totalLinks: totalLinks };
  }

  function filterRecords(records, bookIdx, chapter, query) {
    var normalizedQuery = normalize(query).trim();
    return records.filter(function (record) {
      if (bookIdx !== 'all' && record.bookIdx !== Number(bookIdx)) return false;
      if (chapter !== 'all' && record.chapter !== Number(chapter)) return false;
      return !normalizedQuery || record.searchText.indexOf(normalizedQuery) !== -1;
    });
  }

  return {
    buildRecords: buildRecords,
    filterRecords: filterRecords
  };
})();
