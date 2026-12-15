'use strict';
// stdin: JSON array of texts; stdout: JSON array with how many Bible references each one cites
// (English, Portuguese or Spanish; spoken forms like "João 3, versículo 16" count too).
const { findReferences, spokenReferences, detectionCase } = require('./build_study_book.js');
// social posts write references loosely: «#Romans8:28», «Proverbs 3: 5-6», «Philippians 4 vs 13»
function loosen(line) {
  return line
    .replace(/#(\d?\s?[A-Za-zÀ-ÿ]{2,})(\d{1,3})\s*[:.]\s*(\d{1,3})/g, ' $1 $2:$3')
    .replace(/(\d{1,3})\s*:\s+(\d{1,3})/g, '$1:$2')
    .replace(/(\d{1,3})\s*(?:vs?\.?|vv\.?|verse|verses|versículo|versículos|versiculo|versiculos|versículo)\s*(\d{1,3})/gi, '$1:$2');
}
const texts = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = texts.map(function (text) {
  let best = 0;
  ['eng', 'por', 'spa'].forEach(function (language) {
    const found = new Set();
    text.split('\n').forEach(function (line) {
      findReferences(spokenReferences(detectionCase(loosen(line)), language), language).forEach(function (r) { found.add(String(r)); });
    });
    best = Math.max(best, found.size);
  });
  return best;
});
console.log(JSON.stringify(out));
