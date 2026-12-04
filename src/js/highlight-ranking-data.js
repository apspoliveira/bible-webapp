window.HighlightRankingData = (function () {
  'use strict';

  function normalize(value) {
    return String(value || '').toLocaleLowerCase('pt')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function findDivineTerms(text) {
    var words = String(text || '').match(/[A-Za-zÀ-ÖØ-öø-ÿ]+/g) || [];
    return words.filter(function (word) {
      var normalized = normalize(word);
      return normalized === 'jesus' || normalized === 'cristo' ||
        normalized === 'senhor' || normalized === 'deus' || word === 'Espírito';
    });
  }

  function buildRecords(books, highlighter) {
    if (!Array.isArray(books) || !books.length ||
        !highlighter || typeof highlighter.computeSpans !== 'function') {
      throw new Error('A Bíblia ACF e as regras de palavras coloridas não estão disponíveis.');
    }

    var records = [];
    var totalColoredWords = 0;
    var totalDivineOccurrences = 0;
    for (var bookIdx = 0; bookIdx < books.length; bookIdx++) {
      var book = books[bookIdx];
      for (var chapterIdx = 0; chapterIdx < book.chapters.length; chapterIdx++) {
        var verses = book.chapters[chapterIdx];
        for (var verseIdx = 0; verseIdx < verses.length; verseIdx++) {
          var text = verses[verseIdx] || '';
          var words = text.split(/\s+/).filter(Boolean);
          var spans = highlighter.computeSpans(words);
          var coloredWords = spans.reduce(function (count, style) {
            return count + (style ? 1 : 0);
          }, 0);
          var divineTerms = findDivineTerms(text);
          var score = coloredWords + divineTerms.length;
          totalColoredWords += coloredWords;
          totalDivineOccurrences += divineTerms.length;
          records.push({
            bookIdx: bookIdx,
            chapter: chapterIdx + 1,
            verse: verseIdx + 1,
            reference: book.name + ' ' + (chapterIdx + 1) + ':' + (verseIdx + 1),
            text: text,
            coloredWords: coloredWords,
            divineTerms: divineTerms,
            score: score,
            href: 'index.html?book=' + bookIdx + '&chapter=' + (chapterIdx + 1) +
              '&verse=' + (verseIdx + 1)
          });
        }
      }
    }

    records.sort(function (a, b) {
      return b.score - a.score || b.coloredWords - a.coloredWords ||
        b.divineTerms.length - a.divineTerms.length ||
        a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse;
    });
    records.forEach(function (record, index) { record.rank = index + 1; });
    return {
      records: records,
      totalColoredWords: totalColoredWords,
      totalDivineOccurrences: totalDivineOccurrences,
      totalScore: totalColoredWords + totalDivineOccurrences
    };
  }

  function filterRecords(records, bookIdx, chapter, query) {
    var normalizedQuery = normalize(query).trim();
    return records.filter(function (record) {
      if (bookIdx !== 'all' && record.bookIdx !== Number(bookIdx)) return false;
      if (chapter !== 'all' && record.chapter !== Number(chapter)) return false;
      return !normalizedQuery || normalize(record.reference).indexOf(normalizedQuery) !== -1;
    });
  }

  return {
    buildRecords: buildRecords,
    filterRecords: filterRecords
  };
})();
