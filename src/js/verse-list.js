window.VerseList = (function () {
  'use strict';

  function normalize(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '');
  }

  function generate(input, books) {
    var lines = [];
    var seen = Object.create(null);
    String(input).split(';').forEach(function (part) {
      var reference = part.trim();
      var match = /^(.+?)\s+(\d+)(?::(\d+))?(?:\s*[-–]\s*(\d+)(?::(\d+))?)?$/.exec(reference);
      if (!match) throw new Error('Referência inválida: ' + reference);
      var name = normalize(match[1]);
      var book = books.find(function (item) {
        return normalize(item.name) === name || normalize(item.abbrev) === name;
      });
      if (!book) throw new Error('Livro desconhecido: ' + match[1]);

      var firstChapter = Number(match[2]);
      var firstVerse = match[3] ? Number(match[3]) : 1;
      var lastChapter = firstChapter;
      var lastVerse;
      if (!match[3]) {
        if (match[5]) throw new Error('Intervalo inválido: ' + reference);
        lastChapter = match[4] ? Number(match[4]) : firstChapter;
      } else if (match[5]) {
        lastChapter = Number(match[4]);
        lastVerse = Number(match[5]);
      } else {
        lastVerse = match[4] ? Number(match[4]) : firstVerse;
      }

      var first = book.chapters[firstChapter - 1];
      var last = book.chapters[lastChapter - 1];
      if (!first || !last || firstVerse < 1 || firstVerse > first.length ||
          firstChapter > lastChapter) {
        throw new Error('Capítulo ou versículo inválido: ' + reference);
      }
      if (lastVerse === undefined) lastVerse = last.length;
      if (lastVerse < 1 || lastVerse > last.length ||
          (firstChapter === lastChapter && firstVerse > lastVerse)) {
        throw new Error('Intervalo inválido: ' + reference);
      }
      for (var chapter = firstChapter; chapter <= lastChapter; chapter++) {
        var start = chapter === firstChapter ? firstVerse : 1;
        var end = chapter === lastChapter ? lastVerse : book.chapters[chapter - 1].length;
        for (var verse = start; verse <= end; verse++) {
          var line = book.name + ' ' + chapter + ':' + verse;
          if (!seen[line]) {
            seen[line] = true;
            lines.push(line);
          }
        }
      }
    });
    return lines.join('\n');
  }

  return { generate: generate };
})();
