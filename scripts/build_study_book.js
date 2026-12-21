'use strict';

const fs = require('fs');
const path = require('path');

global.window = global;
global.document = { addEventListener: function () {} };
require('../data/bible_pt.js');
require('../src/js/refs.js');

const LANGUAGES = ['eng', 'por', 'spa'];

function stripAccents(text) {
  return text.replace(/[À-ÿ]/g, function (character) {
    return character.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  });
}
function namePattern(names) {
  return new RegExp(
    '(?:^|[^a-z0-9])(' + Object.keys(names)
      .sort(function (a, b) { return b.length - a.length; })
      .map(function (name) { return name.replace(/^([1-3]) /, '$1\\s*').replace(/ /g, '\\s+'); })
      .join('|') + ')\\.?\\s+(\\d{1,3})[.:](\\d{1,3})(?:\\s*[-–]\\s*(?:(\\d{1,3})[.:])?(\\d{1,3}))?',
    'gi'
  );
}
// Book names written out (Portuguese, Spanish): accents ignored, '.' or ':' between chapter and verse.
const namedBooks = {
  por: { pattern: namePattern(window.BibleRefs.portugueseNames), index: window.BibleRefs.portugueseBookIndex },
  spa: { pattern: namePattern(window.BibleRefs.spanishNames), index: window.BibleRefs.spanishBookIndex },
};

function findReferences(text, language) {
  const found = new Set();
  const named = namedBooks[language];
  const isPortuguese = !!named;
  const original = isPortuguese ? text.normalize('NFC') : text;
  const source = isPortuguese ? stripAccents(original) : original;
  const pattern = isPortuguese ? named.pattern :
    /\b((?:[1-3]\s*)?[A-Z][a-z]{1,13})\.?\s+(\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(?:(\d{1,3}):)?(\d{1,3}))?/g;
  for (const match of source.matchAll(pattern)) {
    let book;
    if (isPortuguese) {
      const start = match.index + match[0].indexOf(match[1]);
      book = named.index(original.slice(start, start + match[1].length));
    } else {
      const link = window.BibleRefs.linkify(match[1] + ' ' + match[2] + ':' + match[3]);
      const ref = /data-ref="(\d+)\.\d+\.\d+\.\d+"/.exec(link);
      if (!ref) continue;
      book = Number(ref[1]);
    }
    if (book === undefined) continue;
    const chapters = window.BIBLE_PT[book].chapters;
    function addRange(firstChapter, firstVerse, lastChapter, lastVerse) {
      if (firstChapter < 1 || firstChapter > chapters.length || firstVerse < 1 ||
          firstVerse > chapters[firstChapter - 1].length ||
          lastChapter < firstChapter || lastChapter > chapters.length ||
          lastVerse < 1 || lastVerse > chapters[lastChapter - 1].length ||
          (lastChapter === firstChapter && lastVerse < firstVerse)) return false;
      for (let chapter = firstChapter; chapter <= lastChapter; chapter++) {
        const start = chapter === firstChapter ? firstVerse : 1;
        const end = chapter === lastChapter ? lastVerse : chapters[chapter - 1].length;
        for (let verse = start; verse <= end; verse++) {
          found.add([book, chapter, verse].join('.'));
        }
      }
      return true;
    }
    let chapter = Number(match[2]);
    if (!addRange(chapter, Number(match[3]), match[4] ? Number(match[4]) : chapter,
      match[5] ? Number(match[5]) : Number(match[3]))) continue;
    if (match[4]) chapter = Number(match[4]);
    let rest = source.slice(match.index + match[0].length);
    const next = isPortuguese
      ? /^[ \t]*[,;][ \t]*(\d{1,3})(?!\d)(?:[.:](\d{1,3})(?!\d))?(?:[ \t]*[-–][ \t]*(?:(\d{1,3})[.:])?(\d{1,3})(?!\d))?/i
      : /^[ \t]*[,;][ \t]*(\d{1,3})(?!\d)(?::(\d{1,3})(?!\d))?(?:[ \t]*[-–][ \t]*(?:(\d{1,3}):)?(\d{1,3})(?!\d))?/i;
    let extra;
    while ((extra = next.exec(rest))) {
      if (!extra[2] && /^[ \t]*[a-zÀ-ÿ]/i.test(rest.slice(extra[0].length))) break;
      const nextChapter = extra[2] ? Number(extra[1]) : chapter;
      const nextVerse = Number(extra[2] || extra[1]);
      const endChapter = extra[3] ? Number(extra[3]) : nextChapter;
      if (!addRange(nextChapter, nextVerse, endChapter, extra[4] ? Number(extra[4]) : nextVerse)) break;
      chapter = endChapter;
      rest = rest.slice(extra[0].length);
    }
  }
  return [...found];
}

function buildOcrBook(id, title, source) {
  if (!source || !LANGUAGES.includes(source.language) || !Array.isArray(source.pages) ||
      !source.pages.length || !source.pages.every(function (page) {
        return Array.isArray(page) && page.every(function (line) { return typeof line === 'string' && line.trim(); });
      }) || !source.pages.some(function (page) { return page.length; })) {
    throw new Error('Invalid OCR data.');
  }
  const lines = [], sections = [], references = {}, emptyPages = [];
  source.pages.forEach(function (page, index) {
    sections.push({ title: 'Captura ' + (index + 1), start: lines.length });
    if (!page.length) {
      emptyPages.push(index + 1);
      lines.push('[Sem texto reconhecido nesta captura.]');
    }
    page.forEach(function (line) {
      const lineNumber = lines.length;
      lines.push(line);
      findReferences(line, source.language).forEach(function (ref) {
        if (!references[ref]) references[ref] = [];
        references[ref].push(lineNumber);
      });
    });
  });
  return { version: 1, id, title, language: source.language, ocr: { emptyPages }, lines, sections, references };
}

function buildPdfBook(id, title, source) {
  if (!source || !LANGUAGES.includes(source.language) || !Array.isArray(source.pages) ||
      !source.pages.length || !source.pages.every(function (page) {
        return Array.isArray(page) && page.every(function (line) { return typeof line === 'string' && line.trim(); });
      }) || !source.pages.some(function (page) { return page.length; }) || !Array.isArray(source.bookmarks)) {
    throw new Error('Invalid PDF data.');
  }
  const headings = {};
  source.bookmarks.forEach(function (item) {
    if (!item || !Number.isInteger(item.page) || item.page < 1 || item.page > source.pages.length ||
        typeof item.title !== 'string' || !item.title.trim()) throw new Error('Invalid PDF bookmark.');
    if (!headings[item.page]) headings[item.page] = [];
    headings[item.page].push(item.title.trim());
  });
  const lines = [], sections = [], references = {}, emptyPages = [];
  source.pages.forEach(function (page, index) {
    const number = index + 1;
    if (number === 1 || headings[number]) {
      sections.push({
        title: headings[number] ? headings[number].join(' / ') : 'Material introdutório',
        start: lines.length
      });
    }
    lines.push('Página do PDF ' + number);
    if (!page.length) {
      emptyPages.push(number);
      lines.push('[Sem texto extraível nesta página.]');
    }
    page.forEach(function (line) {
      const lineNumber = lines.length;
      lines.push(line);
      findReferences(line, source.language).forEach(function (ref) {
        if (!references[ref]) references[ref] = [];
        references[ref].push(lineNumber);
      });
    });
  });
  return { version: 1, id, title, language: source.language, pdf: { emptyPages }, lines, sections, references };
}

// Sermons read references aloud: "Proverbs 23, verse 7", "James chapter 1
// verses 19 and 20", "Apocalipse capítulo 13, versículo 16", "Juan 3, versículo
// 16". Rewrite them as "Proverbs 23:7", "James 1:19, 1:20"… so findReferences
// sees them (only for detection: the transcript keeps what was said).
const SPOKEN = {
  eng: { chapter: 'chapter', verse: 'verses?', to: 'to|through|thru', and: 'and' },
  por: { chapter: 'cap[ií]tulo', verse: 'vers[ií]culos?|verso', to: 'a|at[eé]', and: 'e' },
  spa: { chapter: 'cap[ií]tulo', verse: 'vers[ií]culos?|verso', to: 'a|al|hasta', and: 'y' }
};
function spokenReferences(text, language) {
  const words = SPOKEN[language];
  if (!words) return text;
  const book = '((?:[1-3]|I{1,3})?\\s*[A-ZÀ-Ý][a-zà-ÿ]{1,13})';
  const pattern = new RegExp(book + '\\s*,?\\s+(?:(?:' + words.chapter + ')\\s+)?(\\d{1,3})\\s*[,.]?\\s+(?:' + words.verse +
    ')\\s+(\\d{1,3})(?:\\s*(?:(-|–|' + words.to + ')|(,|' + words.and + '))\\s*(\\d{1,3}))?(?!\\s*:)', 'g');
  return text.replace(pattern, function (all, name, chapter, verse, to, and, last) {
    return name + ' ' + chapter + ':' + verse + (last ? (to ? '-' + last : ', ' + chapter + ':' + last) : '');
  });
}

// Some transcripts (older 3ABN captions) are all in capitals: "REVELATION 1,
// VERSE 7". Book names are only recognised capitalised, so such a line is read
// as "Revelation 1, Verse 7" for the detection (the text itself is kept).
function detectionCase(text) {
  const letters = text.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const upper = letters.replace(/[^A-ZÀ-Þ]/g, '').length;
  if (letters.length < 8 || upper < letters.length * 0.8) return text;
  return text.toLowerCase().replace(/(^|[^a-zà-ÿ])([a-zà-ÿ])/g, function (all, before, first) {
    return before + first.toUpperCase();
  }).replace(/\b(?:Chapter|Verses?|To|Through|Thru|And|Cap[íi]tulo|Vers[íi]culos?|Verso|E|Y|A|Al|Hasta|At[ée])\b/g,
    function (word) { return word.toLowerCase(); });
}

// A video transcript: one line per paragraph, each with the second it starts at,
// so the reader can link the line back to that moment in the video.
function buildTranscriptBook(id, title, source) {
  const media = source && source.media;
  const youtube = source && typeof source.videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(source.videoId);
  const otherPlatform = media && typeof media === 'object' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(media.platform)) &&
    media.platform !== 'youtube' && typeof media.url === 'string';
  if (!source || !LANGUAGES.includes(source.language) || !(youtube || otherPlatform) || !Array.isArray(source.paragraphs) ||
      !source.paragraphs.length || !source.paragraphs.every(function (item) {
        return item && Number.isInteger(item.start) && item.start >= 0 &&
          typeof item.text === 'string' && item.text.trim();
      })) {
    throw new Error('Invalid transcript data.');
  }
  const sectionSeconds = Number.isInteger(source.sectionSeconds) && source.sectionSeconds > 0 ? source.sectionSeconds : 300;
  function clock(seconds) {
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
  }
  const lines = [], starts = [], sections = [], references = {};
  let nextSection = 0;
  source.paragraphs.forEach(function (item) {
    if (item.start >= nextSection || !sections.length) {
      sections.push({ title: clock(sections.length ? Math.floor(item.start / sectionSeconds) * sectionSeconds : 0), start: lines.length });
      nextSection = (Math.floor(item.start / sectionSeconds) + 1) * sectionSeconds;
    }
    const lineNumber = lines.length;
    lines.push(item.text.trim());
    starts.push(item.start);
    findReferences(spokenReferences(detectionCase(item.text), source.language), source.language).forEach(function (ref) {
      if (!references[ref]) references[ref] = [];
      references[ref].push(lineNumber);
    });
  });
  // YouTube keeps its `youtube` block; other platforms (AudioVerse, Internet
  // Archive…) get `media`: where the page and the playable file are.
  const where = youtube ? { youtube: { videoId: source.videoId, starts } }
    : { media: { platform: media.platform, url: media.url, media: typeof media.media === 'string' ? media.media : '',
      approximate: media.approximate === true, starts } };
  return Object.assign({ version: 1, id, title, language: source.language }, where, { lines, sections, references });
}

// Articles from a website (one magazine issue, one quarter…): each article is a
// section; its first line says who wrote it and when, and `articles` keeps the
// address of each article (by the line its section starts at) so the reader
// can link back to the original page.
function buildArticlesBook(id, title, source) {
  if (!source || !LANGUAGES.includes(source.language) || !Array.isArray(source.articles) || !source.articles.length ||
      !source.articles.every(function (item) {
        return item && typeof item.title === 'string' && item.title.trim() && typeof item.url === 'string' &&
          (item.url === '' || /^https:\/\//.test(item.url)) && Array.isArray(item.paragraphs) && item.paragraphs.length &&
          item.paragraphs.every(function (text) { return typeof text === 'string' && text.trim(); });
      })) {
    throw new Error('Invalid articles data.');
  }
  const lines = [], sections = [], references = {}, articles = [];
  function add(text, detect) {
    const lineNumber = lines.length;
    lines.push(text);
    if (!detect) return;
    findReferences(text.normalize('NFC'), source.language).forEach(function (ref) {
      if (!references[ref]) references[ref] = [];
      references[ref].push(lineNumber);
    });
  }
  source.articles.forEach(function (item) {
    const start = lines.length;
    sections.push({ title: item.title.trim(), start });
    articles.push({ start, url: item.url, author: String(item.author || ''), date: String(item.date || '') });
    const byline = [item.author, item.date].filter(Boolean).join(' · ');
    add(byline || item.title.trim(), false);
    item.paragraphs.forEach(function (text) { add(text.replace(/\s+/g, ' ').trim(), true); });
    add('', false);
  });
  return { version: 1, id, title, language: source.language, articles, lines, sections, references };
}

function buildBook(id, title, source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const sections = [{ title: 'Material introdutório', start: 0 }];
  let sawAppendix = false;
  const divorceChapters = [
    'Divorce and Remarriage Today', 'Marriage', 'Singleness',
    'Divorce and Remarriage in the Old Testament',
    'Divorce and Remarriage in the Teaching of Jesus',
    'Divorce and Remarriage in the Teaching of Jesus and of St Paul',
    'Singleness After Marriage', 'Biblical Conclusions', 'Educating',
    'Caring', 'Reconciling', 'Bearing Witness'
  ];
  lines.forEach(function (line, index) {
    const text = line.trim();
    if (id === 'divorce-remarriage') {
      const number = Number(text);
      if (!/^\d+$/.test(text) || !divorceChapters[number - 1]) return;
      let next = index + 1;
      while (next < lines.length && !lines[next].trim()) next++;
      if (lines[next] && lines[next].trim() === divorceChapters[number - 1]) {
        sections.push({ title: 'Chapter ' + number + ' — ' + divorceChapters[number - 1], start: index });
      }
      return;
    }
    if (id === 'love-and-respect') {
      const heading = /^(?:## (Source: .+)|### ((?:INTRODUCTION|PART ONE|CHAPTER ONE): .+))$/.exec(text);
      if (heading) sections.push({ title: heading[1] || heading[2], start: index });
      return;
    }
    if (id === 'highly-effective-marriage') {
      const heading = /^(?:### (Chapter \d+: .+)|## (Before You Begin|Appendix|Selected Bibliography|Back Cover))$/.exec(text);
      if (heading) sections.push({ title: heading[1] || heading[2], start: index });
      return;
    }
    const chapter = /^Chapter (?:[IVX]+|\d+)$/.test(text);
    const appendix = /^Appendix [A-Z]$/.test(text);
    const endIndex = text === 'Index' && sawAppendix;
    if (!chapter && !appendix && !endIndex) return;
    if (appendix) sawAppendix = true;
    let subtitle = '';
    if (!endIndex) {
      let next = index + 1;
      while (next < lines.length && !lines[next].trim()) next++;
      subtitle = next < lines.length ? lines[next].trim() : '';
    }
    sections.push({ title: text + (subtitle ? ' — ' + subtitle : ''), start: index });
  });
  const references = {};
  lines.forEach(function (line, index) {
    findReferences(line).forEach(function (ref) {
      if (!references[ref]) references[ref] = [];
      references[ref].push(index);
    });
  });
  return { version: 1, id, title, lines, sections, references };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const ocr = args[0] === '--ocr';
  const pdf = args[0] === '--pdf';
  const transcript = args[0] === '--transcript';
  const articles = args[0] === '--articles';
  if (ocr || pdf || transcript || articles) args.shift();
  const [id, input, title, outputArg] = args;
  if (!id || !/^[a-z0-9-]+$/.test(id) || !input || !title) {
    console.error('Usage: node build_study_book.js [--ocr|--pdf|--transcript|--articles] <id> <source> <title> [<output.json>]');
    process.exit(1);
  }
  // Default: the collection's folder (study-book-paths.js); importers that know more pass the path.
  const output = outputArg ? path.resolve(outputArg) :
    path.join(__dirname, '..', 'data', 'study-books', require('../src/js/study-book-paths.js').folder(id), id + '.json');
  if (fs.existsSync(output)) {
    console.error('Output already exists: ' + output);
    process.exit(1);
  }
  const source = fs.readFileSync(input, 'utf8');
  const data = ocr ? buildOcrBook(id, title, JSON.parse(source)) :
    pdf ? buildPdfBook(id, title, JSON.parse(source)) :
      transcript ? buildTranscriptBook(id, title, JSON.parse(source)) :
        articles ? buildArticlesBook(id, title, JSON.parse(source)) : buildBook(id, title, source);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(data), { encoding: 'utf8', flag: 'wx' });
  const restored = JSON.parse(fs.readFileSync(output, 'utf8'));
  if (ocr || pdf || transcript || articles ? JSON.stringify(restored) !== JSON.stringify(data) :
    restored.lines.join('\n') !== source.replace(/\r\n?/g, '\n')) {
    throw new Error('Source text verification failed.');
  }
  console.log('Exported ' + data.lines.length + ' lines, ' + data.sections.length +
    ' sections and ' + Object.keys(data.references).length + ' referenced verses.');
}

module.exports = { findReferences, spokenReferences, detectionCase, buildBook, buildOcrBook, buildPdfBook, buildTranscriptBook, buildArticlesBook };
