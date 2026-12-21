// Hands a list of Bible references over to the free practice editor
// (index.html → "Ficheiro .md / prática livre"), one reference per line, so
// that other pages (e.g. the Sabbath School lesson) can send their texts there.
//
// The list travels through localStorage (it can hold hundreds of verses, too
// long for a URL); index.html?freePractice=import picks it up, adds the
// references that the chosen practice tab doesn't have yet and removes it.
window.FreePracticeLink = (function () {
  'use strict';

  var IMPORT_KEY = 'bibleFreePractice.import.v1';
  var WINDOW_NAME = 'biblePractice';

  function bible() { return window.BIBLE_PT || []; }

  // passages: [{bookIdx, chapter, verseStart, chapterEnd, verseEnd}] →
  // ["Gênesis 6:9", ...], one per verse, in order, without repeats.
  function verseLines(passages) {
    var lines = [];
    var seen = Object.create(null);
    (passages || []).forEach(function (p) {
      var book = p && bible()[p.bookIdx];
      if (!book) return;
      var chapterEnd = p.chapterEnd || p.chapter;
      for (var c = p.chapter; c <= chapterEnd; c++) {
        var verses = book.chapters[c - 1] || [];
        var from = c === p.chapter ? p.verseStart : 1;
        var to = c === chapterEnd ? Math.min(p.verseEnd || from, verses.length) : verses.length;
        for (var v = from; v <= to; v++) {
          var line = book.name + ' ' + c + ':' + v;
          if (!seen[line]) { seen[line] = 1; lines.push(line); }
        }
      }
    });
    return lines;
  }

  function verseKeys(passages) {
    var keys = [];
    var seen = Object.create(null);
    (passages || []).forEach(function (p) {
      var book = p && bible()[p.bookIdx];
      if (!book) return;
      var chapterEnd = p.chapterEnd || p.chapter;
      for (var c = p.chapter; c <= chapterEnd; c++) {
        var verses = book.chapters[c - 1] || [];
        var from = c === p.chapter ? p.verseStart : 1;
        var to = c === chapterEnd ? Math.min(p.verseEnd || from, verses.length) : verses.length;
        for (var v = from; v <= to; v++) {
          var key = p.bookIdx + '.' + c + '.' + v;
          if (!seen[key]) { seen[key] = 1; keys.push(key); }
        }
      }
    });
    return keys;
  }

  function cleanOrigin(origin) {
    if (!origin || typeof origin !== 'object' ||
        !/^[a-z0-9][a-z0-9_-]{0,39}$/i.test(origin.collection || '') ||
        !/^[a-z0-9][a-z0-9._-]{0,199}$/i.test(origin.id || '')) return null;
    var references = Array.isArray(origin.references)
      ? origin.references.filter(function (ref) { return typeof ref === 'string' && /^\d+\.\d+\.\d+$/.test(ref); }).slice(0, 3000)
      : [];
    return { collection: origin.collection, id: origin.id, references: references };
  }

  function open(lines, tabName, origin) {
    lines = (lines || []).filter(Boolean);
    if (!lines.length) return false;
    try {
      var data = { tab: tabName || 'Prática livre', lines: lines, at: Date.now() };
      var source = cleanOrigin(origin);
      if (source) data.origin = source;
      localStorage.setItem(IMPORT_KEY, JSON.stringify(data));
    } catch (e) {
      window.alert('Não foi possível passar os versículos para a prática livre: ' + e.message);
      return false;
    }
    // from /app/ (or any subfolder) the practice page is still the one at the site root
    var web = /^https?:/.test(location.protocol);
    var inApp = false;
    try { inApp = web && !!(window.__BIBLIA_SHELL__ || (window.top && window.top.__BIBLIA_SHELL__)); } catch (e) { /* other origin */ }
    var url = inApp ? '/app/praticar/memorizar?freePractice=import' : (web ? '/' : '') + 'index.html?freePractice=import';
    var win = window.open(url, WINDOW_NAME);
    if (win) win.focus();
    else location.href = url;
    return true;
  }

  function openPassages(passages, tabName, origin) {
    var source = cleanOrigin(origin);
    if (source) source.references = verseKeys(passages);
    return open(verseLines(passages), tabName, source);
  }

  // Used by index.html: returns {tab, lines} once, then forgets it.
  function take() {
    try {
      var raw = localStorage.getItem(IMPORT_KEY);
      localStorage.removeItem(IMPORT_KEY);
      var data = raw ? JSON.parse(raw) : null;
      if (!data || !Array.isArray(data.lines)) return null;
      return {
        tab: String(data.tab || 'Prática livre'),
        lines: data.lines.map(String),
        origin: cleanOrigin(data.origin)
      };
    } catch (e) {
      return null;
    }
  }

  // Lines from `lines` whose reference isn't on any line of `text` yet.
  function missingLines(text, lines) {
    var have = Object.create(null);
    String(text || '').split('\n').forEach(function (line) {
      var m = line.trim().match(/^(.+?\s\d+:\d+)(?=\s|$)/);
      if (m) have[m[1]] = 1;
    });
    return lines.filter(function (line) { return !have[line.trim()]; });
  }

  return {
    IMPORT_KEY: IMPORT_KEY,
    verseLines: verseLines,
    verseKeys: verseKeys,
    open: open,
    openPassages: openPassages,
    take: take,
    missingLines: missingLines
  };
})();
