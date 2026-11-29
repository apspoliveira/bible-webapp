window.CommentaryRankingData = (function () {
  'use strict';

  function normalize(value) {
    return String(value || '').toLocaleLowerCase('pt')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function prepare(stats, bible, bookIds) {
    if (!stats || stats.version !== 1 || stats.metric !== 'whitespace-word-count' ||
        !Array.isArray(stats.verses) || !Array.isArray(bible) || !Array.isArray(bookIds)) {
      throw new Error('O índice de comentários tem um formato inválido.');
    }

    var bookOrder = Object.create(null);
    bookIds.forEach(function (id, index) { bookOrder[id] = index; });
    var rows = stats.verses.map(function (item) {
      var index = bookOrder[item.book];
      if (index === undefined || !Number.isInteger(item.chapter) || item.chapter < 1 ||
          !Number.isInteger(item.verse) || item.verse < 1 ||
          !Number.isInteger(item.words) || item.words < 0 ||
          !Number.isInteger(item.comments) || item.comments < 1) {
        throw new Error('O índice contém uma contagem de comentário inválida.');
      }
      var book = bible[index];
      if (!book) throw new Error('Falta o nome do livro bíblico ' + item.book + '.');
      return {
        bookId: item.book,
        bookIdx: index,
        chapter: item.chapter,
        verse: item.verse,
        words: item.words,
        comments: item.comments,
        reference: book.name + ' ' + item.chapter + ':' + item.verse,
        href: 'commentary.html?book=' + encodeURIComponent(item.book) +
          '&chapter=' + item.chapter + '&verse=' + item.verse
      };
    });

    rows.sort(function (a, b) {
      return b.words - a.words || b.comments - a.comments ||
        a.bookIdx - b.bookIdx || a.chapter - b.chapter || a.verse - b.verse;
    });
    rows.forEach(function (row, index) {
      row.rank = index + 1;
      row.searchText = normalize(row.reference);
    });
    return rows;
  }

  function filter(rows, bookId, chapter, query) {
    var normalizedQuery = normalize(query).trim();
    return rows.filter(function (row) {
      return (bookId === 'all' || row.bookId === bookId) &&
        (chapter === 'all' || row.chapter === Number(chapter)) &&
        (!normalizedQuery || row.searchText.indexOf(normalizedQuery) !== -1);
    });
  }

  return { prepare: prepare, filter: filter };
})();
