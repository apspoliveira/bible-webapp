// Pure helpers for the Sabbath School study page (escola-sabatina.html):
// Bible references in the Adventech lesson markup, lesson dates and the
// HTML allow-list used to show lesson text. No DOM access except in
// sanitizeHtml, so the reference/date logic can be tested in Node.
window.SabbathSchoolRefs = (function () {
  'use strict';

  // OSIS book codes (as used in <a class="verse" verse="Judg44-Judg416">) in
  // canonical order: the index matches BIBLE_PT / TSK_REFS (0 = Genesis).
  var OSIS = [
    'Gen', 'Exod', 'Lev', 'Num', 'Deut', 'Josh', 'Judg', 'Ruth', '1Sam', '2Sam',
    '1Kgs', '2Kgs', '1Chr', '2Chr', 'Ezra', 'Neh', 'Esth', 'Job', 'Ps', 'Prov',
    'Eccl', 'Song', 'Isa', 'Jer', 'Lam', 'Ezek', 'Dan', 'Hos', 'Joel', 'Amos',
    'Obad', 'Jonah', 'Mic', 'Nah', 'Hab', 'Zeph', 'Hag', 'Zech', 'Mal',
    'Matt', 'Mark', 'Luke', 'John', 'Acts', 'Rom', '1Cor', '2Cor', 'Gal', 'Eph',
    'Phil', 'Col', '1Thess', '2Thess', '1Tim', '2Tim', 'Titus', 'Phlm', 'Heb', 'Jas',
    '1Pet', '2Pet', '1John', '2John', '3John', 'Jude', 'Rev'
  ];
  var ALIASES = {
    psa: 18, psalm: 18, psalms: 18, pss: 18, sng: 21, cant: 21, eze: 25, ezk: 25,
    jon: 31, mat: 39, mrk: 40, luk: 41, jhn: 42, act: 43, phm: 56, jam: 58, jms: 58,
    '1jn': 61, '2jn': 62, '3jn': 63, jud: 64, re: 65, apoc: 65
  };
  var BOOK_INDEX = Object.create(null);
  OSIS.forEach(function (code, index) { BOOK_INDEX[code.toLowerCase()] = index; });
  Object.keys(ALIASES).forEach(function (code) { BOOK_INDEX[code] = ALIASES[code]; });

  // Commentary page document ids (commentary.html?book=...), same order.
  var COMMENTARY_IDS = [
    'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth', '1samuel', '2samuel',
    '1kings', '2kings', '1chronicles', '2chronicles', 'ezra', 'nehemiah', 'esther', 'job', 'psalms', 'proverbs',
    'ecclesiastes', 'songofsolomon', 'isaiah', 'jeremiah', 'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel', 'amos',
    'obadiah', 'jonah', 'micah', 'nahum', 'habakkuk', 'zephaniah', 'haggai', 'zechariah', 'malachi',
    'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1corinthians', '2corinthians', 'galatians', 'ephesians',
    'philippians', 'colossians', '1thessalonians', '2thessalonians', '1timothy', '2timothy', 'titus', 'philemon', 'hebrews', 'james',
    '1peter', '2peter', '1john', '2john', '3john', 'jude', 'revelation'
  ];

  function bookIndex(code) {
    var index = BOOK_INDEX[String(code || '').toLowerCase()];
    return index === undefined ? -1 : index;
  }

  function appearsInLabel(label, chapter, verse) {
    if (!label) return false;
    return new RegExp('(^|\\D)' + chapter + ':' + verse + '(\\D|$)').test(label);
  }

  // "Judg416" -> every valid {bookIdx, chapter, verse} reading of the digits.
  function candidates(token, verseCount) {
    var match = /^([1-3]?[A-Za-z]+)(\d+)$/.exec(String(token).trim());
    if (!match) return [];
    var book = bookIndex(match[1]);
    if (book < 0) return [];
    var digits = match[2];
    var found = [];
    for (var cut = 1; cut < digits.length; cut++) {
      if (digits.charAt(cut) === '0') continue; // a verse never starts with 0
      var chapter = Number(digits.slice(0, cut));
      var verse = Number(digits.slice(cut));
      var count = verseCount(book, chapter);
      if (chapter >= 1 && count && verse >= 1 && verse <= count) {
        found.push({ bookIdx: book, chapter: chapter, verse: verse });
      }
    }
    if (verseCount(book, Number(digits))) {
      // A bare chapter ("Ps23"): the whole chapter. Chosen when it is the
      // only reading or when the label shows the chapter without a verse.
      found.push({ bookIdx: book, chapter: Number(digits), verse: 1, wholeChapter: true });
    }
    return found;
  }

  function matchesLabel(label, c) {
    if (!label) return false;
    if (c.wholeChapter) return new RegExp('(^|\\D)' + c.chapter + '(?![\\d:])').test(label);
    return appearsInLabel(label, c.chapter, c.verse);
  }

  function choose(list, label, hint) {
    if (list.length <= 1) return list[0] || null;
    var inLabel = list.filter(function (c) { return matchesLabel(label, c); });
    if (inLabel.length) return inLabel[0];
    if (hint) {
      var sameChapter = list.filter(function (c) { return c.bookIdx === hint.bookIdx && c.chapter === hint.chapter; });
      if (sameChapter.length) return sameChapter[0];
    }
    return list[0];
  }

  // Parses a lesson verse attribute ("2Pet25,Judg44-Judg416,Rev11-Rev13")
  // into passages {bookIdx, chapter, verseStart, chapterEnd, verseEnd}.
  // verseCount(bookIdx, chapter) returns the number of verses (0 if none);
  // label is the visible link text, used to settle ambiguous digits.
  function parseVerseAttr(attr, verseCount, label) {
    var passages = [];
    var previous = null;
    String(attr || '').split(/[,;]/).forEach(function (part) {
      part = part.trim();
      if (!part) return;
      var ends = part.split('-');
      var start = choose(candidates(ends[0], verseCount), label, previous);
      if (!start) return;
      var passage = {
        bookIdx: start.bookIdx, chapter: start.chapter, verseStart: start.verse,
        chapterEnd: start.chapter, verseEnd: start.verse
      };
      if (start.wholeChapter) passage.verseEnd = verseCount(start.bookIdx, start.chapter);
      if (ends[1]) {
        var endList = candidates(ends[1], verseCount).filter(function (c) {
          return c.bookIdx === start.bookIdx &&
            (c.chapter > start.chapter || (c.chapter === start.chapter && c.verse >= start.verse));
        });
        var end = choose(endList, label, start);
        if (end) {
          passage.chapterEnd = end.chapter;
          passage.verseEnd = end.wholeChapter ? verseCount(end.bookIdx, end.chapter) : end.verse;
        }
      }
      passages.push(passage);
      previous = { bookIdx: passage.bookIdx, chapter: passage.chapterEnd };
    });
    return passages;
  }

  function formatPassage(passage, bookNames) {
    var name = (bookNames && bookNames[passage.bookIdx]) || OSIS[passage.bookIdx];
    var text = name + ' ' + passage.chapter + ':' + passage.verseStart;
    if (passage.chapterEnd !== passage.chapter) return text + '–' + passage.chapterEnd + ':' + passage.verseEnd;
    if (passage.verseEnd !== passage.verseStart) return text + '-' + passage.verseEnd;
    return text;
  }

  function passageKey(passage) {
    return [passage.bookIdx, passage.chapter, passage.verseStart, passage.chapterEnd, passage.verseEnd].join('.');
  }

  // "05/12/2026" -> Date at local midnight (null when malformed).
  function parseDate(text) {
    var match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(text || '').trim());
    if (!match) return null;
    var date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
    return isNaN(date.getTime()) ? null : date;
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  // Item whose start_date..end_date contains today; otherwise the latest one
  // that has already started; otherwise the first.
  function findCurrent(items, today) {
    var now = startOfDay(today || new Date()).getTime();
    var started = null;
    for (var i = 0; i < (items || []).length; i++) {
      var start = parseDate(items[i].start_date);
      var end = parseDate(items[i].end_date);
      if (!start) continue;
      if (start.getTime() <= now && (!end || now <= end.getTime())) return items[i];
      if (start.getTime() <= now && (!started || start.getTime() > parseDate(started.start_date).getTime())) {
        started = items[i];
      }
    }
    return started || (items && items[0]) || null;
  }

  var WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  function weekdayLabel(dateText) {
    var date = parseDate(dateText);
    return date ? WEEKDAYS[date.getDay()] : '';
  }

  function sameDay(dateText, today) {
    var date = parseDate(dateText);
    return !!date && date.getTime() === startOfDay(today || new Date()).getTime();
  }

  // Lesson HTML comes from a third-party API: keep only a small set of
  // formatting tags, Bible-reference links and https links.
  var ALLOWED = {
    P: 1, H2: 1, H3: 1, H4: 1, H5: 1, BLOCKQUOTE: 1, STRONG: 1, B: 1, EM: 1, I: 1, U: 1, CODE: 1,
    UL: 1, OL: 1, LI: 1, BR: 1, SUP: 1, SUB: 1, SPAN: 1, A: 1, HR: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TD: 1, TH: 1
  };
  var DROP_WITH_CONTENT = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, TEMPLATE: 1, NOSCRIPT: 1, SVG: 1, MATH: 1 };

  function sanitizeHtml(html, doc) {
    var parsed = new DOMParser().parseFromString('<div>' + String(html || '') + '</div>', 'text/html');
    var target = (doc || document).createElement('div');
    function copy(node, into) {
      Array.prototype.forEach.call(node.childNodes, function (child) {
        if (child.nodeType === 3) {
          into.appendChild((doc || document).createTextNode(child.nodeValue));
          return;
        }
        if (child.nodeType !== 1 || DROP_WITH_CONTENT[child.tagName]) return;
        if (!ALLOWED[child.tagName]) { copy(child, into); return; }
        var el = (doc || document).createElement(child.tagName.toLowerCase());
        if (child.tagName === 'A') {
          var verse = child.getAttribute('verse');
          var href = child.getAttribute('href') || '';
          if (verse && /^[\w,\- ]+$/.test(verse)) {
            el.className = 'verse';
            el.setAttribute('verse', verse);
            el.setAttribute('href', '#');
          } else if (/^https:\/\//i.test(href)) {
            el.setAttribute('href', href);
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
          }
        } else if (child.tagName === 'I' && child.classList.contains('added')) {
          el.className = 'added';
        }
        copy(child, el);
        into.appendChild(el);
      });
    }
    copy(parsed.body.firstChild, target);
    return target;
  }

  return {
    OSIS: OSIS,
    COMMENTARY_IDS: COMMENTARY_IDS,
    bookIndex: bookIndex,
    parseVerseAttr: parseVerseAttr,
    formatPassage: formatPassage,
    passageKey: passageKey,
    parseDate: parseDate,
    findCurrent: findCurrent,
    weekdayLabel: weekdayLabel,
    sameDay: sameDay,
    sanitizeHtml: sanitizeHtml
  };
})();
