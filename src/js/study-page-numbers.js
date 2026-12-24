// Page numbers of the printed edition, left in the text by the PDF and e-book extraction. They are taken out
// when a book is loaded; the data files are not changed, and every line keeps its position.
(function (root) {
  'use strict';

  var PAGE_NOTE = /^\s*Página do PDF \d+\s*$/i;
  var ALONE = /^\s*(\d{1,4}|[ivxlc]{1,7})\s*$/i;                    // the number at the foot of a page
  var MARK = /(^|[\s”"’'.,;:!?])(?:\[\s*(?:pg\.?\s*)?\d{1,4}\s*\]|\{\d{1,4}\})/gi;  // «[10]», «[pg 082]», «{160}»; not «19:20[19]»
  var LEADER = /(?:\s*\.){5,}\s*(?:\d{1,4}|[ivxlc]{1,7})?(?=\s|$)/gi; // «Título . . . . . 23» in a table of contents
  // in a line that has leaders: an entry with only one dot left, and a page number in roman figures
  var SHORT_LEADER = /\s*\.\s+\d{1,4}(?=\s+(?:Capítulo|Chapter|Seção|Secção|Section|Parte|Part)\b)/g;
  var ROMAN_END = /[ \t]+[ivxl]{2,7}(?=\n|$)/g;
  var NUMBER = '(?:\\d{1,4}|[ivxlc]{1,7})';
  var HEADER_START = new RegExp('^' + NUMBER + '\\s+(\\D.{2,80})$', 'i');  // «8 Atos Dos Apóstolos»
  var HEADER_END = new RegExp('^(.{2,80}?\\D)\\s+' + NUMBER + '$', 'i');   // «O Propósito de Deus 7»
  var NUMBERED_TITLE = /^(capítulo|chapter|seção|secção|section|parte|part|salmo|psalm|lição|lesson|livro|book|volume|vol\.?)$/i;

  // the words of a running header, or '' when the line is not shaped like one
  function headerWords(line) {
    var text = line.trim(), found = HEADER_START.exec(text) || HEADER_END.exec(text);
    if (!found || NUMBERED_TITLE.test(found[1].trim())) return '';
    return found[1].trim().toLowerCase();
  }

  function clean(book) {
    var lines = book.lines;
    var paged = lines.some(function (line) { return PAGE_NOTE.test(line); });
    var headers = [], seen = Object.create(null);
    if (paged) {
      // a header is what comes right after the start of a page, on two pages or more
      for (var i = 0; i < lines.length - 1; i++) {
        if (!PAGE_NOTE.test(lines[i])) continue;
        var words = headerWords(lines[i + 1]);
        if (!words) continue;
        headers.push([i + 1, words]);
        seen[words] = (seen[words] || 0) + 1;
      }
    }
    headers.forEach(function (header) { if (seen[header[1]] > 1) lines[header[0]] = ''; });
    for (var n = 0; n < lines.length; n++) {
      // the extraction often leaves a space inside curly quotes: «“ principados», «serão. ”»
      lines[n] = lines[n].replace(/([“‘])[ \t]+/g, '$1').replace(/[ \t]+([”])/g, '$1');
      // a number alone on its line is only a page number in a book made of pages
      if (paged && ALONE.test(lines[n])) lines[n] = '';
      else {
        var text = lines[n].replace(MARK, '$1'), listed = text.replace(LEADER, '\n');
        if (listed !== text) listed = listed.replace(SHORT_LEADER, '\n').replace(ROMAN_END, '');
        lines[n] = listed.replace(/ *\n */g, '\n').replace(/ {2,}/g, ' ').trim();
      }
    }
    return book;
  }

  if (typeof module !== 'undefined') module.exports = { clean: clean };
  else root.StudyPageNumbers = { clean: clean };
})(this);
