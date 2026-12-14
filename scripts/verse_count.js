'use strict';
// stdin: JSON array of texts; stdout: JSON array with how many Bible references each one cites
// (English, Portuguese or Spanish; spoken forms like "João 3, versículo 16" count too).
const { findReferences, spokenReferences, detectionCase } = require('./build_study_book.js');
const texts = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = texts.map(function (text) {
  let best = 0;
  ['eng', 'por', 'spa'].forEach(function (language) {
    const found = new Set();
    text.split('\n').forEach(function (line) {
      findReferences(spokenReferences(detectionCase(line), language), language).forEach(function (r) { found.add(String(r)); });
    });
    best = Math.max(best, found.size);
  });
  return best;
});
console.log(JSON.stringify(out));
