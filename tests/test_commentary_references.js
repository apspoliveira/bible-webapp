'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi() {
  const window = {
    BibleRefs: {
      linkify(text) {
        return text.replace(/John\s+(\d+):(\d+)(?:-(\d+))?/g, (_, chapter, first, last) =>
          '<a data-ref="42.' + chapter + '.' + first + '.' + (last || first) + '">John</a>');
      },
      link(bookIdx, chapter, first, last, label) {
        return '<a data-ref="' + [bookIdx, chapter, first, last].join('.') + '">' + label + '</a>';
      }
    }
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'commentary-references.js'), 'utf8'),
    { window },
    { filename: 'commentary-references.js' }
  );
  return window.CommentaryReferences;
}

function loadRealApi() {
  const window = {
    BIBLE_PT: JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'bible_pt.json'), 'utf8'))
  };
  const document = { addEventListener() {} };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'refs.js'), 'utf8'),
    { window, document, setTimeout, clearTimeout },
    { filename: 'refs.js' }
  );
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'commentary-books.js'), 'utf8'),
    { window },
    { filename: 'commentary-books.js' }
  );
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'commentary-references.js'), 'utf8'),
    { window },
    { filename: 'commentary-references.js' }
  );
  return window;
}

test('extracts named and chapter-context references without duplicates', () => {
  const api = loadApi();

  assert.deepEqual(
    JSON.parse(JSON.stringify(api.extract('See John 3:16-17; also vv. 2–3 and vv. 2–3.', 42, 3))),
    [
      [42, 3, 16, 17],
      [42, 3, 2, 3]
    ]
  );
});

test('follows commentary references only through the requested depth', async () => {
  const api = loadApi();
  const paragraphsByVerse = {
    '42:3:15': ['See John 3:16.'],
    '42:3:16': ['Compare John 3:17.'],
    '42:3:17': ['Also see John 3:18.']
  };
  const result = await api.collect(
    [{ bookIdx: 42, chapter: 3, verse: 15 }],
    2,
    10,
    source => Promise.resolve(paragraphsByVerse[[source.bookIdx, source.chapter, source.verse].join(':')] || []),
    (bookIdx, chapter, first, last) => 'John ' + chapter + ':' + first + (last > first ? '-' + last : '')
  );

  assert.deepEqual(
    JSON.parse(JSON.stringify(result.references.map(item => [item.reference, item.depth]))),
    [['John 3:16', 1], ['John 3:17', 2]]
  );
  assert.equal(result.maxDepthReached, 2);
  assert.equal(result.truncated, false);
});

test('exports only commentary references when commentary mode is enabled', () => {
  const api = loadApi();
  const tskReferences = [
    { reference: 'Génesis 1:1' },
    { reference: 'João 3:16' },
    { reference: 'João 3:16' }
  ];
  const commentaryReferences = [{ reference: 'João 3:16' }, { reference: 'Romanos 8:28' }];

  assert.equal(api.exportReferences(tskReferences, commentaryReferences, true), 'João 3:16\nRomanos 8:28');
  assert.equal(api.exportReferences(tskReferences, commentaryReferences, false), 'Génesis 1:1\nJoão 3:16');
  assert.equal(api.exportReferences(tskReferences, commentaryReferences, true, 1), 'João 3:16');
  assert.equal(api.exportReferences(tskReferences, commentaryReferences, false, 1), 'Génesis 1:1');
  assert.equal(api.exportReferences(tskReferences, commentaryReferences, false, 2), 'Génesis 1:1\nJoão 3:16');
});

test('expands verse ranges to one verse per line when exporting references', () => {
  const api = loadApi();
  const references = [
    { reference: 'João 3:16-18' },
    { reference: '1 Coríntios 12:4' },
    { reference: 'João 3:17' },
    { reference: 'Salmos 23:1–3' }
  ];

  assert.equal(
    api.exportReferences(references, [], false),
    'João 3:16\nJoão 3:17\nJoão 3:18\n1 Coríntios 12:4\nSalmos 23:1\nSalmos 23:2\nSalmos 23:3'
  );
  assert.equal(api.exportReferences(references, [], false, 1), 'João 3:16\nJoão 3:17\nJoão 3:18');
});

test('orders commentary references by weighted score for relevance', () => {
  const api = loadApi();
  const references = [
    { reference: 'Gênesis 1:1', bookIdx: 0, chapter: 1, verseStart: 1, depth: 1, weightedScore: 2 },
    { reference: 'João 3:16', bookIdx: 42, chapter: 3, verseStart: 16, depth: 2, weightedScore: 8 }
  ];

  assert.deepEqual(
    JSON.parse(JSON.stringify(api.sortReferences(references, 'relevance').map(item => item.reference))),
    ['João 3:16', 'Gênesis 1:1']
  );
});

test('John 3:6 returns its cited passages without adding John 3:7-10', async () => {
  const window = loadRealApi();
  const ids = window.COMMENTARY_BOOK_IDS;
  const bible = window.BIBLE_PT;
  const john = ids.indexOf('john');
  const cache = Object.create(null);
  const formatReference = (bookIdx, chapter, first, last) =>
    bible[bookIdx].name + ' ' + chapter + ':' + first + (last > first ? '-' + last : '');
  const result = await window.CommentaryReferences.collect(
    [{ bookIdx: john, chapter: 3, verse: 6 }],
    2,
    200,
    source => {
      const id = ids[source.bookIdx];
      if (!cache[id]) {
        cache[id] = JSON.parse(fs.readFileSync(
          path.join(__dirname, '..', 'data', 'commentary', id + '.json'),
          'utf8'
        ));
      }
      const entries = cache[id].entries[source.chapter] && cache[id].entries[source.chapter][source.verse];
      return Promise.resolve((entries || []).flatMap(entry => entry.paragraphs || []));
    },
    formatReference
  );
  const references = result.references.map(item => item.reference);

  assert.ok(references.includes('João 1:13'));
  assert.ok(references.includes('Gênesis 1:21'));
  assert.ok(references.includes('Romanos 6:12-18'));
  assert.equal(references.some(reference => /^João 3:(7|8|9|10)$/.test(reference)), false);
});

test('John 3:1-10 commentary results exclude TSK-only references', async () => {
  const window = loadRealApi();
  const ids = window.COMMENTARY_BOOK_IDS;
  const bible = window.BIBLE_PT;
  const john = ids.indexOf('john');
  const cache = Object.create(null);
  const formatReference = (bookIdx, chapter, first, last) =>
    bible[bookIdx].name + ' ' + chapter + ':' + first + (last > first ? '-' + last : '');
  const result = await window.CommentaryReferences.collect(
    Array.from({ length: 10 }, (_, index) => ({ bookIdx: john, chapter: 3, verse: index + 1 })),
    1,
    200,
    source => {
      const id = ids[source.bookIdx];
      if (!cache[id]) {
        cache[id] = JSON.parse(fs.readFileSync(
          path.join(__dirname, '..', 'data', 'commentary', id + '.json'),
          'utf8'
        ));
      }
      const entries = cache[id].entries[source.chapter] && cache[id].entries[source.chapter][source.verse];
      return Promise.resolve((entries || []).flatMap(entry => entry.paragraphs || []));
    },
    formatReference
  );
  const references = result.references.map(item => item.reference);

  assert.equal(references.includes('Mateus 22:29'), false);
  assert.equal(references.includes('João 6:52'), false);
});

test('Romans 2:1 drops "vs. 18–32", which does not exist in Romans 2', async () => {
  const window = loadRealApi();
  const ids = window.COMMENTARY_BOOK_IDS;
  const bible = window.BIBLE_PT;
  const romans = ids.indexOf('romans');
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'commentary', 'romans.json'), 'utf8'));
  const formatReference = (bookIdx, chapter, first, last) =>
    bible[bookIdx].name + ' ' + chapter + ':' + first + (last > first ? '-' + last : '');
  const isValidTarget = (bookIdx, chapter, first, last) => {
    const verses = bible[bookIdx] && bible[bookIdx].chapters[chapter - 1];
    return !!verses && first >= 1 && last >= first && last <= verses.length;
  };
  const result = await window.CommentaryReferences.collect(
    [{ bookIdx: romans, chapter: 2, verse: 1 }],
    1,
    200,
    source => Promise.resolve((data.entries[source.chapter][source.verse] || [])
      .flatMap(entry => entry.paragraphs || [])),
    formatReference,
    isValidTarget
  );
  const references = result.references.map(item => item.reference);

  assert.equal(references.includes('Romanos 2:18-32'), false);
  assert.ok(references.includes('Romanos 1:18-32'));
  result.references.forEach(item =>
    assert.ok(isValidTarget(item.bookIdx, item.chapter, item.verseStart, item.verseEnd), item.reference));
});
