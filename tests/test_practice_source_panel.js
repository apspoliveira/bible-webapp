const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const { JSDOM } = require('../frontend/node_modules/jsdom');

test('context shows excerpts and saves the source without offering Gemini', async () => {
  const dom = new JSDOM('<!doctype html><aside></aside>', {
    url: 'http://localhost:8791/',
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const calls = [];
  let saved;
  window.fetch = async (url) => {
    calls.push(url);
    return {
      ok: true,
      json: async () => ({
        source: { title: 'Livro' },
        paragraphs: [{ line: 3, text: 'Um excerto.', references: ['42.3.16'] }],
      }),
    };
  };
  window.MessageIdeasStore = { addSource: (idea) => { saved = idea; } };
  window.eval(fs.readFileSync('src/js/practice-source-context.js', 'utf8'));

  const panel = window.document.querySelector('aside');
  window.PracticeSourceContext.update(panel, { collection: 'study', id: 'book-1' }, '42.3.16', 'João 3:16');
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.match(panel.textContent, /Um excerto\./);
  assert.doesNotMatch(panel.textContent, /Gemini|síntese/i);
  const save = [...panel.querySelectorAll('button')].find((item) => item.textContent === 'Guardar ideia de mensagem');
  assert.ok(save);
  save.click();
  assert.equal(saved.reference, 'João 3:16');
  assert.equal(saved.source.id, 'book-1');
  assert.equal(saved.source.line, 3);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^\/practice-context\?/);
  dom.window.close();
});
