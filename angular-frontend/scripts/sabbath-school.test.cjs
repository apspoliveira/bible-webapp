const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');

test('links every archive period and opens the original site safely', () => {
  const html = readFileSync(join(__dirname, '..', '..', 'escola-sabatina.html'), 'utf8');
  const dom = new JSDOM(html);
  const links = Array.from(dom.window.document.querySelectorAll('main a'));
  const periods = links.slice(1).map((link) => link.textContent.trim().match(/^(\d{4})–(\d{4})/).slice(1).map(Number));
  assert.equal(links[0].href, 'https://ssnet.org/study-guides/lesson-archives/');
  assert.equal(periods.length, 18);
  assert.equal(periods[0][1], 2029);
  assert.equal(periods.at(-1)[0], 1852);
  for (let i = 0; i < periods.length - 1; i++) {
    assert.equal(periods[i][0] - 1, periods[i + 1][1]);
  }
  for (const link of links) {
    assert.equal(new URL(link.href).origin, 'https://ssnet.org');
    assert.equal(link.target, '_top');
    assert.match(link.rel, /\bnoopener\b/);
    assert.match(link.rel, /\bnoreferrer\b/);
  }
  dom.window.close();
});
