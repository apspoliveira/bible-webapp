const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { JSDOM } = require('jsdom');

const script = readFileSync(join(__dirname, '..', '..', 'src', 'js', 'grisda-articles.js'), 'utf8');

async function widget(data) {
  const dom = new JSDOM('<!doctype html><body></body>', {
    url: 'http://localhost/study-library.html',
    runScripts: 'outside-only',
  });
  Object.defineProperty(dom.window.document, 'currentScript', {
    value: { src: 'http://localhost/src/js/grisda-articles.js' },
  });
  dom.window.fetch = async () => ({ ok: true, json: async () => data });
  dom.window.eval(script);
  const element = dom.window.document.createElement('grisda-articles');
  dom.window.document.body.append(element);
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { dom, element };
}

test('paginates and searches titles while linking to the source', async () => {
  const data = { version: 1, articles: Array.from({ length: 21 }, (_, index) => ({
    title: index === 20 ? 'Último artigo' : `Artigo ${index}`,
    url: `https://www.grisda.org/article-${index}`,
  })) };
  const { dom, element } = await widget(data);
  const buttons = element.querySelectorAll('button');
  assert.equal(element.querySelectorAll('li').length, 20);
  buttons[1].click();
  assert.equal(element.querySelector('li a').textContent, 'Último artigo');
  assert.equal(element.querySelector('li a').href, 'https://www.grisda.org/article-20');
  const input = element.querySelector('input');
  input.value = 'ultimo';
  input.dispatchEvent(new dom.window.Event('input'));
  assert.match(element.querySelector('[role=status]').textContent, /^1 de 21 títulos no índice/);
  assert.equal(element.querySelectorAll('li').length, 1);
  dom.window.close();
});

test('rejects invalid external links and keeps search disabled', async () => {
  const { dom, element } = await widget({ version: 1, articles: [
    { title: 'Artigo', url: 'https://example.com/article' },
  ] });
  assert.match(element.querySelector('[role=alert]').textContent, /endereço inválido/);
  assert.equal(element.querySelector('input').disabled, true);
  dom.window.close();
});
