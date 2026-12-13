'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { findReferences, buildBook, buildOcrBook, buildPdfBook } = require('../scripts/build_study_book.js');
const { build: buildOptions, buildMany } = require('../src/js/study-reference-options.js');
const { parseArticle, buildCollection } = require('../scripts/import_grisda_articles.js');
const bri = require('../scripts/import_bri_articles.js');

test('imports BRI paragraphs, notes and tables while indexing biblical references', function () {
  const input = {
    collectedAt: '2026-12-06', pdfs: {},
    articles: [{
      title: 'Artigo BRI', url: 'https://adventistbiblicalresearch.org/pt/articles/example',
      status: 200, authors: [{ name: 'Autor' }], publishedAt: '2020', abstract: null, files: [{ name: 'PDF' }],
      body: { type: 'doc', content: [
        { type: 'paragraph', content: [
          { type: 'text', text: 'João 3:16' },
          { type: 'footnoteReference', content: [{ type: 'text', text: '1' }] },
        ] },
        { type: 'footnote', attrs: { id: 'fn:1' }, content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Nota importante' }] },
        ] },
        { type: 'table', content: [{ type: 'tableRow', content: [
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Primeiro' }] }] },
          { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Segundo' }] }] },
          { type: 'tableCell', content: [{ type: 'bulletList', content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Terceiro' }] }] },
          ] }] },
        ] }] },
        { type: 'image', attrs: { alt: 'Diagrama' } },
      ] },
    }],
  };
  const result = bri.buildCollection(input);
  assert.equal(result.sections.length, 1);
  assert.ok(result.lines.includes('João 3:16[1]'));
  assert.ok(result.lines.includes('[1] Nota importante'));
  assert.ok(result.lines.includes('Primeiro | Segundo | - Terceiro'));
  assert.ok(result.lines.includes('[Imagem não incluída: Diagrama]'));
  assert.ok(result.lines.some((line) => /Anexos.*não incluídos/.test(line)));
  assert.deepEqual(result.references['42.3.16'], [result.lines.indexOf('João 3:16[1]')]);
  assert.deepEqual(result.bri.sources, input.articles);
  assert.throws(() => bri.buildCollection({ ...input, articles: [input.articles[0], input.articles[0]] }), /duplicado/);
  assert.throws(() => bri.renderBody({ type: 'doc', content: [{ type: 'unexpected' }] }), /não suportado/);
});

test('imports GRI articles with source metadata, missing-text warnings and references', function () {
  const input = (title, url, body) => `---\ntitulo: "${title}"\nautor: "Autor"\ndata: "2020"\nfonte: "${url}"\ntipo_na_listagem: "Read More"\n---\n${body}`;
  const first = parseArticle('001.md', input('Primeiro', 'https://www.grisda.org/one', 'Texto John 3:16.\n'));
  const second = parseArticle('002.md', input('Segundo', 'https://www.grisda.org/two', '_Não foi possível obter o conteúdo integral deste artigo._\n'));
  const collection = buildCollection([first, second]);
  assert.equal(collection.sections[1].title, '002.md — Segundo [apenas resumo]');
  assert.equal(collection.gri.sources[0].url, 'https://www.grisda.org/one');
  assert.equal(collection.gri.sources[1].incomplete, true);
  assert.equal(collection.lines.slice(0, collection.sections[1].start).join('\n'), first.body);
  assert.deepEqual(collection.references['42.3.16'], [0]);
  assert.throws(() => buildCollection([first, first]), /Ficheiro duplicado/);
  assert.throws(() => parseArticle('bad.md', input('A', 'https://example.com/a', 'Text')), /Fonte inválida/);
});

test('indexes explicit verses and same- or cross-chapter ranges', function () {
  assert.deepEqual(findReferences('Rev 1:1, and John 3:16–17.'), [
    '65.1.1', '42.3.16', '42.3.17'
  ]);
  assert.deepEqual(findReferences('Revelation 1:20–2:2'), [
    '65.1.20', '65.2.1', '65.2.2'
  ]);
  assert.deepEqual(findReferences('Rev 1:1 and Rev 1:1'), ['65.1.1']);
});

test('does not assign chapter-only, implicit, invalid, or reversed references', function () {
  assert.deepEqual(findReferences('Revelation 5 and 1:2, and Rev 23:1.'), []);
  assert.deepEqual(findReferences('Rev 1:20–1:3 and John 3:16–25:9'), []);
});

test('indexes Portuguese names, accents and chapter-verse separators', function () {
  assert.deepEqual(findReferences('1Tessalonicenses 4.6; João 3:16–17; Gênesis 1.1', 'por'), [
    '51.4.6', '42.3.16', '42.3.17', '0.1.1'
  ]);
  assert.deepEqual(findReferences('1 Tessalonicenses 0.1; João 3.99; João 3.4–2.3', 'por'), []);
  assert.deepEqual(findReferences('At 2:38, 39; 4:32 e 1Co 13:1-2; Jó 1:1 e Jo 3:16; II Tim 2:1', 'por'), [
    '43.2.38', '43.2.39', '43.4.32', '45.13.1', '45.13.2', '17.1.1', '42.3.16', '54.2.1'
  ]);
  assert.deepEqual(findReferences('A árvore Árvore João 3:16.', 'por'), ['42.3.16']);
  assert.deepEqual(findReferences('Isaiah 14:13, 14; 15:1 and John 3:16'), [
    '22.14.13', '22.14.14', '22.15.1', '42.3.16'
  ]);
});

test('indexes and links Spanish names and abbreviations', function () {
  assert.deepEqual(findReferences('Véase Génesis 1:1; 1 Rey 3:4; Apoc. 14:6 y Juan 3.16-17; Hch 2:38', 'spa'), [
    '0.1.1', '10.3.4', '65.14.6', '42.3.16', '42.3.17', '43.2.38',
  ]);
  assert.deepEqual(findReferences('Jn 1:1 y Job 1:1', 'spa'), ['42.1.1', '17.1.1']);
  assert.deepEqual(findReferences('Juan 3.99', 'spa'), []);
  const linked = window.BibleRefs.linkifySpanish('Mateo 5:3 <x>');
  assert.match(linked, /data-ref="39\.5\.3\.3"/);
  assert.match(linked, /&lt;x&gt;/);
});

test('links Portuguese names and abbreviations to the corresponding verses', function () {
  const linked = global.BibleRefs.linkifyPortuguese('Árvore alta; Jó 1:1; Jo 3:16 e At 2:38-39 <x>');
  assert.match(linked, /data-ref="17\.1\.1\.1"/);
  assert.match(linked, /data-ref="42\.3\.16\.16"/);
  assert.match(linked, /data-ref="43\.2\.38\.39"/);
  assert.match(linked, /&lt;x&gt;/);
  assert.doesNotMatch(global.BibleRefs.linkifyPortuguese('Jo 3:99'), /data-ref=/);
});

test('OCR import preserves paragraphs and marks pages with no recognized text', function () {
  const data = buildOcrBook('scan', 'Scan', {
    language: 'por', pages: [['Texto com João 3.16.', 'Outro parágrafo.'], [], ['Salmo 1:1']]
  });
  assert.deepEqual(data.sections.map(function (item) { return item.start; }), [0, 2, 3]);
  assert.deepEqual(data.ocr.emptyPages, [2]);
  assert.equal(data.language, 'por');
  assert.deepEqual(data.references['42.3.16'], [0]);
  assert.deepEqual(data.references['18.1.1'], [3]);
  assert.throws(function () { buildOcrBook('bad', 'Bad', { language: 'eng', pages: [[]] }); }, /Invalid OCR/);
});

test('PDF import indexes text, bookmarks and pages with no extractable text', function () {
  const data = buildPdfBook('pdf', 'PDF', {
    language: 'por',
    pages: [['Texto de Jo 3:16, 17.'], [], ['At 2:38']],
    bookmarks: [{ page: 3, title: 'Secção' }, { page: 3, title: 'Capítulo' }]
  });
  assert.deepEqual(data.sections, [
    { title: 'Material introdutório', start: 0 },
    { title: 'Secção / Capítulo', start: 4 }
  ]);
  assert.deepEqual(data.pdf.emptyPages, [2]);
  assert.deepEqual(data.references['42.3.16'], [1]);
  assert.deepEqual(data.references['42.3.17'], [1]);
  assert.deepEqual(data.references['43.2.38'], [5]);
  assert.throws(function () {
    buildPdfBook('bad', 'Bad', { language: 'eng', pages: [['x']], bookmarks: [{ page: 0, title: 'x' }] });
  }, /Invalid PDF bookmark/);
});

test('preserves the full source and locates chapters and matching lines', function () {
  const source = 'Front matter\n\nChapter I\n\nFirst title\n\nText (Rev 1:1–2).\n\nAppendix A\n\nNotes\n';
  const data = buildBook('sample', 'Sample', source);
  assert.equal(data.lines.join('\n'), source);
  assert.deepEqual(data.sections.map(function (item) { return item.start; }), [0, 2, 8]);
  assert.equal(data.sections[1].title, 'Chapter I — First title');
  assert.deepEqual(data.references['65.1.1'], [6]);
  assert.deepEqual(data.references['65.1.2'], [6]);
});

test('locates real source headings without treating tables or page labels as chapters', function () {
  const divorce = 'Front\n1\nDivorce and Remarriage Today\n2\n8\n2\nMarriage\n';
  const d = buildBook('divorce-remarriage', 'Divorce', divorce);
  assert.equal(d.lines.join('\n'), divorce);
  assert.deepEqual(d.sections.map(function (item) { return item.start; }), [0, 1, 5]);
  const love = '# Title\n### INTRODUCTION: FIRST\n### Left Page\n## Source: 12.jpg (Capítulo 2)\n### Right Page\n';
  const l = buildBook('love-and-respect', 'Love', love);
  assert.equal(l.lines.join('\n'), love);
  assert.deepEqual(l.sections.map(function (item) { return item.start; }), [0, 1, 3]);
  const marriage = '## Contents\n- Chapter 1\n## Before You Begin\n## Part 1: Title\n### Chapter 1: Marriage\n## Appendix\n### FOR HELP:\n';
  const m = buildBook('highly-effective-marriage', 'Marriage', marriage);
  assert.equal(m.lines.join('\n'), marriage);
  assert.deepEqual(m.sections.map(function (item) { return item.start; }), [0, 2, 4, 5]);
});

test('options include only indexed books, chapters and verses in numeric order', function () {
  const bible = [{ chapters: [Array(12), Array(3)] }, { chapters: [Array(4)] }];
  const tree = buildOptions({
    '0.1.10': [1], '0.1.2': [2], '0.2.3': [3], '1.1.1': [4], '1.1.2': []
  }, bible, 5);
  assert.deepEqual(Object.keys(tree), ['0', '1']);
  assert.deepEqual(Object.keys(tree[0]), ['1', '2']);
  assert.deepEqual(tree[0][1], [2, 10]);
  assert.deepEqual(tree[1][1], [1]);
  assert.deepEqual(Object.keys(buildOptions({}, bible, 5)), []);
});

test('rejects invalid indexed references and source lines', function () {
  const bible = [{ chapters: [Array(3)] }];
  assert.throws(function () { buildOptions({ '0.1.4': [0] }, bible, 1); }, /inválida/);
  assert.throws(function () { buildOptions({ '0.01.1': [0] }, bible, 1); }, /inválida/);
  assert.throws(function () { buildOptions({ '0.1.1': [1] }, bible, 1); }, /Linha inválida/);
});

test('combines only indexed references from all books and validates each index', function () {
  const bible = [{ chapters: [Array(10), Array(2)] }, { chapters: [Array(2)] }];
  const books = [
    { lines: ['a'], references: { '0.1.3': [0], '0.1.9': [0], '1.1.1': [] } },
    { lines: ['b'], references: { '0.1.3': [0], '0.1.1': [0], '0.2.2': [0] } }
  ];
  const tree = buildMany(books, bible);
  assert.deepEqual(tree[0][1], [1, 3, 9]);
  assert.deepEqual(tree[0][2], [2]);
  assert.deepEqual(Object.keys(tree), ['0']);
  books[1].references['0.1.2'] = [1];
  assert.throws(function () { buildMany(books, bible); }, /Linha inválida/);
});

test('return link preserves study state and cannot navigate to another site', function () {
  const script = fs.readFileSync(require.resolve('../src/js/study-return.js'), 'utf8');
  function run(query) {
    const link = { href: '', classList: { remove: function (name) { link.visible = name === 'd-none'; } } };
    vm.runInNewContext(script, {
      URLSearchParams: URLSearchParams,
      location: { search: query },
      document: { getElementById: function () { return link; } }
    });
    return link;
  }
  assert.equal(run('').visible, undefined);
  const state = new URLSearchParams({ studyBook: 'love-and-respect', scope: 'all', bibleBook: '0', chapter: '2', verse: '24', resultPage: '1' });
  const link = run('?' + new URLSearchParams({ studyReturn: state.toString() }));
  assert.equal(link.visible, true);
  assert.equal(link.href, 'study-library.html?' + state.toString());
  state.set('collection', 'prophecy');
  const prophecyLink = run('?' + new URLSearchParams({ studyReturn: state.toString() }));
  assert.equal(prophecyLink.href, 'study-library.html?' + state.toString());
  assert.equal(prophecyLink.textContent, 'Voltar ao Espírito de Profecia');
  assert.match(run('?' + new URLSearchParams({ studyReturn: 'https://evil.example/' })).href, /^study-library\.html\?/);
});

test('imports Sabbath School quarters, strips NBSP, and indexes English references', function () {
  const sabbath = require('../scripts/import_sabbath_lessons.js');
  const bookPaths = require('../src/js/study-book-paths.js');
  const sample = [
    '<<<SSNET-QUARTER 26d>>>',
    '<<<SSNET-LESSON less01.html|The Creator Speaks>>>',
    'The Gift of Prophecy',
    'God spoke to us (Heb. 1:1-2\u00a0and John 3:16).',
    '<<<SSNET-QUARTER 96a>>>',
    '<<<SSNET-LESSON 96a01.html|How to Study>>>',
    'Sabbath School Lessons',
    'Read Gen. 1:1 today.',
  ].join('\n');
  const quarters = sabbath.parseLessonsFile(sample);
  assert.equal(quarters.length, 2);
  const first = sabbath.buildQuarterBook(quarters[0]);
  assert.equal(first.id, 'sabbath-26d');
  assert.equal(first.title, '2026 T4 — The Gift of Prophecy');
  assert.equal(first.sections.length, 1);
  assert.deepEqual(first.references['57.1.1'], [2]);
  assert.deepEqual(first.references['57.1.2'], [2]);
  assert.deepEqual(first.references['42.3.16'], [2]);
  assert.equal(bookPaths.path('sabbath-26d'), 'data/study-books/escola-sabatina/sabbath-26d.json');
  const old = sabbath.buildQuarterBook(quarters[1]);
  assert.equal(old.title, '1996 T1 — Lições da Escola Sabatina');
});
