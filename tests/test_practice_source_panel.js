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
        source: { collection: 'study', id: 'book-1', title: 'Livro' },
        reference: '42.3.16',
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

test('context width can be adjusted with buttons and keyboard', async () => {
  const dom = new JSDOM('<!doctype html><div class="ss-ipractice-layout"><div></div><aside></aside></div>', {
    url: 'http://localhost:8791/',
    runScripts: 'outside-only',
  });
  const { window } = dom;
  window.fetch = async () => ({
    ok: true,
    json: async () => ({ source: { collection: 'study', id: 'book-1', title: 'Livro' }, reference: '42.3.16', paragraphs: [] }),
  });
  window.eval(fs.readFileSync('src/js/practice-source-context.js', 'utf8'));
  const panel = window.document.querySelector('aside');
  window.PracticeSourceContext.update(panel, { collection: 'study', id: 'book-1' }, '42.3.16', 'João 3:16');
  await new Promise((resolve) => setTimeout(resolve, 0));
  const handle = window.document.querySelector('[role=separator]');
  const layout = panel.parentElement;
  assert.equal(handle.getAttribute('aria-valuenow'), '40');
  window.document.querySelector('[aria-label="Diminuir largura do contexto"]').click();
  assert.equal(layout.style.getPropertyValue('--practice-context-width'), '35%');
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  assert.equal(handle.getAttribute('aria-valuenow'), '40');
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  assert.equal(handle.getAttribute('aria-valuenow'), '15');
  window.PracticeSourceContext.hide(panel);
  assert.equal(panel.hidden, true);
  dom.window.close();
});

test('rejects a context from a different verse or document', async () => {
  const dom = new JSDOM('<!doctype html><aside></aside>', {
    url: 'http://localhost:8791/',
    runScripts: 'outside-only',
  });
  const { window } = dom;
  let result;
  window.fetch = async () => ({ ok: true, json: async () => result });
  window.eval(fs.readFileSync('src/js/practice-source-context.js', 'utf8'));
  const panel = window.document.querySelector('aside');
  for (const [source, reference] of [
    [{ collection: 'study', id: 'book-1' }, '42.1.1'],
    [{ collection: 'study', id: 'book-2' }, '65.7.2'],
    [{ collection: 'prophecy', id: 'book-1' }, '65.7.2'],
  ]) {
    result = { source, reference, paragraphs: [{ text: 'Excerto errado' }] };
    window.PracticeSourceContext.update(panel, { collection: 'study', id: 'book-1' }, '65.7.2', 'Apocalipse 7:2');
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(panel.textContent, /não corresponde ao versículo ou documento/);
    assert.doesNotMatch(panel.textContent, /Excerto errado|Guardar ideia/);
    window.PracticeSourceContext.hide(panel);
  }
  dom.window.close();
});

test('a late response cannot replace the current verse context', async () => {
  const dom = new JSDOM('<!doctype html><aside></aside>', {
    url: 'http://localhost:8791/',
    runScripts: 'outside-only',
  });
  const { window } = dom;
  const pending = [];
  window.fetch = () => new Promise((resolve) => pending.push(resolve));
  window.eval(fs.readFileSync('src/js/practice-source-context.js', 'utf8'));
  const panel = window.document.querySelector('aside');
  const source = { collection: 'study', id: 'book-1' };
  window.PracticeSourceContext.update(panel, source, '42.1.1', 'João 1:1');
  window.PracticeSourceContext.update(panel, source, '65.7.2', 'Apocalipse 7:2');
  const response = (reference, text) => ({
    ok: true,
    json: async () => ({ source, reference, paragraphs: [{ text }] }),
  });
  pending[1](response('65.7.2', 'Contexto atual'));
  await new Promise((resolve) => setTimeout(resolve, 0));
  pending[0](response('42.1.1', 'Contexto antigo'));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(panel.textContent, /Apocalipse 7:2.*Contexto atual/s);
  assert.doesNotMatch(panel.textContent, /Contexto antigo/);
  dom.window.close();
});
