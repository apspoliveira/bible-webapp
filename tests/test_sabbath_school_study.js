'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadApi(videos, requested) {
  const window = { BIBLE_PT: [], DataLoader: { isLoaded: () => true, loadMany: () => Promise.resolve(true), sizeMb: () => 0 } };
  const context = {
    window,
    URLSearchParams,
    fetch: (url) => {
      requested.push(url);
      return Promise.resolve({ ok: true, json: () => Promise.resolve(videos) });
    }
  };
  for (const file of ['sabbath-school-refs.js', 'sabbath-school-study.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'src', 'js', file), 'utf8'), context, { filename: file });
  }
  return window.SabbathStudy;
}

const LISTING = [
  { channel: '3ABN Australia Radio', videoId: 'aaaaaaaaaaa', title: 'Sabbath School Lesson 10 Summary – Prophetic Authority and Relevance | Q4 2026' },
  { channel: '3ABN Português', videoId: 'bbbbbbbbbbb', title: '“Autoridade e Relevância Profética”|Painel da Escola Sabatina da 3ABN–Lição 10, 4º Trimestre de 2026' },
  { channel: '3ABN Sabbath School Panel', videoId: 'ccccccccccc', title: 'Prophetic Authority and Relevance | 3ABN Sabbath School Panel Takeaways' },
  { channel: 'Outro', videoId: 'ddddddddddd', title: 'Painel da Escola Sabatina – Lição 10, 4° Trimestre 2026' },
  { channel: 'Outro', videoId: 'eeeeeeeeeee', title: 'Sabbath School Lesson 10 Summary – Authentic Christian Ministry | Q3 2026' },
  { channel: 'Outro', videoId: 'fffffffffff', title: 'Lição 10, 4º Trimestre de 2025' },
  { channel: 'Outro', videoId: 'ggggggggggg', title: 'Lesson 100 Q4 2026' },
  { channel: 'Duplicado', videoId: 'aaaaaaaaaaa', title: 'Sabbath School Lesson 10 Summary – Prophetic Authority and Relevance | Q4 2026' }
];

test('finds the videos of one lesson by title or by lesson number + quarter', async () => {
  const requested = [];
  const api = loadApi(LISTING, requested);
  const videos = await api.findVideos({
    lesson: 10, quarter: 4, year: 2026,
    titles: ['Autoridade e Relevância Profética', 'Prophetic Authority and Relevance']
  });
  assert.deepEqual(videos.map((v) => v.videoId).sort(), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd']);
  assert.equal(requested.length, 1);
  const params = new URLSearchParams(requested[0].split('?')[1]);
  assert.ok(params.getAll('contains').includes('autoridade e relevancia profetica'));
  assert.ok(params.getAll('contains').includes('licao 10'));
});

test('passage keys and refs round-trip', () => {
  const api = loadApi([], []);
  assert.deepEqual(JSON.parse(JSON.stringify(api.passageFromKey('6.4.4.4.16'))),
    { bookIdx: 6, chapter: 4, verseStart: 4, chapterEnd: 4, verseEnd: 16 });
  assert.deepEqual(JSON.parse(JSON.stringify(api.passageFromRef('65.12.11.11'))),
    { bookIdx: 65, chapter: 12, verseStart: 11, chapterEnd: 12, verseEnd: 11 });
  assert.equal(api.passageFromKey('bad'), null);
});
