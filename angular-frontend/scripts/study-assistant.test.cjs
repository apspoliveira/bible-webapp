const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const source = readFileSync(join(__dirname, '..', '..', 'src', 'js', 'study-assistant.js'), 'utf8');

async function setup(fetch, useOllama = true, WorkerClass) {
  const dom = new JSDOM('<!doctype html><body><p id="passage">Texto de referência</p></body>', {
    url: 'http://127.0.0.1:8791/app/', runScripts: 'outside-only',
  });
  Object.defineProperty(dom.window.document, 'currentScript', {
    value: { src: 'http://127.0.0.1:8791/src/js/study-assistant.js' },
  });
  dom.window.HTMLElement.prototype.scrollIntoView = function () {};
  dom.window.fetch = fetch;
  if (WorkerClass) dom.window.Worker = WorkerClass;
  dom.window.eval(source);
  dom.window.document.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  const root = dom.window.document.querySelector('#study-assistant');
  root.querySelector('.sa-launch').click();
  if (useOllama) {
    root.querySelector('#sa-engine').value = 'ollama';
    root.querySelector('#sa-engine').dispatchEvent(new dom.window.Event('change'));
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { dom, root };
}

test('requires local-mode confirmation, excludes cloud models, and sends only chosen context', async () => {
  const calls = [];
  const { dom, root } = await setup(async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/api/tags')) return { ok: true, json: async () => ({ models: [
      { name: 'qwen3.5:9b' }, { name: 'model:cloud' }, { name: 'remote:latest', remote_host: 'example.com' },
    ] }) };
    return { ok: true, json: async () => ({ message: { content: 'Verifique João 3:16.' } }) };
  });
  assert.deepEqual(Array.from(root.querySelector('#sa-model').options, (o) => o.value), ['qwen3.5:9b']);
  const form = root.querySelector('form');
  root.querySelector('#sa-question').value = 'Explique a passagem';
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  assert.equal(calls.length, 1);
  assert.match(root.querySelector('.sa-status').textContent, /Confirme primeiro/);
  const range = dom.window.document.createRange();
  range.selectNodeContents(dom.window.document.querySelector('#passage'));
  dom.window.getSelection().removeAllRanges();
  dom.window.getSelection().addRange(range);
  assert.equal(root.querySelector('#sa-context').value, '');
  root.querySelector('.sa-select').click();
  assert.equal(root.querySelector('#sa-context').value, 'Texto de referência');
  root.querySelector('.sa-local').checked = true;
  form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  const body = JSON.parse(calls[1].options.body);
  assert.equal(calls[1].url, 'http://127.0.0.1:11434/api/chat');
  assert.match(body.messages[1].content, /Texto de referência/);
  assert.equal(calls[1].options.redirect, 'error');
  assert.equal(calls[1].options.credentials, 'omit');
  assert.match(root.querySelector('.sa-messages').textContent, /Verifique João 3:16/);
  assert.equal(root.querySelector('#sa-context').value, '');
  root.querySelector('.sa-clear').click();
  assert.equal(root.querySelector('.sa-messages').textContent, '');
  dom.window.close();
});

test('uses the integrated worker by default without sending the question to Ollama', async () => {
  let messages;
  class MockWorker {
    constructor() { this.handlers = {}; }
    addEventListener(type, handler) { this.handlers[type] = handler; }
    removeEventListener(type) { delete this.handlers[type]; }
    postMessage(data) {
      messages = data.messages;
      setTimeout(() => this.handlers.message({ data: { type: 'answer', answer: 'Resposta local.', cached: false } }), 0);
    }
    terminate() {}
  }
  const { dom, root } = await setup(() => { throw new Error('Rede Ollama não esperada'); }, false, MockWorker);
  root.querySelector('#sa-question').value = 'Pergunta local';
  root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(messages[1].content, 'Pergunta local');
  assert.match(root.querySelector('.sa-messages').textContent, /Resposta local/);
  assert.match(root.querySelector('.sa-status').textContent, /modelo não ficou guardado/);
  dom.window.close();
});

test('cancels the integrated worker and retains the question', async () => {
  let terminated = false;
  class MockWorker {
    addEventListener() {}
    removeEventListener() {}
    postMessage() {}
    terminate() { terminated = true; }
  }
  const { dom, root } = await setup(() => { throw new Error('Rede não esperada'); }, false, MockWorker);
  root.querySelector('#sa-question').value = 'Pergunta';
  root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  root.querySelector('.sa-cancel').click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(terminated, true);
  assert.equal(root.querySelector('#sa-question').value, 'Pergunta');
  assert.match(root.querySelector('.sa-status').textContent, /cancelado/);
  dom.window.close();
});

test('shows unavailable service and never enables a model on failure', async () => {
  const { dom, root } = await setup(async () => { throw new Error('offline'); });
  assert.equal(root.querySelector('#sa-model').disabled, true);
  assert.match(root.querySelector('.sa-status').textContent, /Não foi possível contactar/);
  dom.window.close();
});

test('reports model failures without adding a successful answer', async () => {
  const { dom, root } = await setup(async (url) => url.endsWith('/api/tags')
    ? { ok: true, json: async () => ({ models: [{ name: 'qwen3.5:9b' }] }) }
    : { ok: false, status: 503 });
  root.querySelector('.sa-local').checked = true;
  root.querySelector('#sa-question').value = 'Pergunta';
  root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(root.querySelector('.sa-status').textContent, /HTTP 503/);
  assert.equal(root.querySelector('.sa-messages').textContent, '');
  assert.equal(root.querySelector('#sa-question').value, 'Pergunta');
  dom.window.close();
});

test('preserves edits made while a response is being generated', async () => {
  let finish;
  const { dom, root } = await setup(async (url) => url.endsWith('/api/tags')
    ? { ok: true, json: async () => ({ models: [{ name: 'qwen3.5:9b' }] }) }
    : new Promise((resolve) => { finish = resolve; }));
  root.querySelector('.sa-local').checked = true;
  const question = root.querySelector('#sa-question');
  const context = root.querySelector('#sa-context');
  question.value = 'Primeira pergunta';
  context.value = 'Primeiro contexto';
  root.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  question.value = 'Pergunta seguinte';
  context.value = 'Contexto seguinte';
  finish({ ok: true, json: async () => ({ message: { content: 'Resposta' } }) });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(question.value, 'Pergunta seguinte');
  assert.equal(context.value, 'Contexto seguinte');
  dom.window.close();
});

test('service worker does not cache Ollama requests', () => {
  const handlers = {};
  const sw = readFileSync(join(__dirname, '..', '..', 'sw.js'), 'utf8');
  vm.runInNewContext(sw, {
    self: { addEventListener: (type, handler) => { handlers[type] = handler; }, location: { origin: 'http://127.0.0.1:8791' } },
    URL,
  });
  let intercepted = false;
  handlers.fetch({
    request: { method: 'GET', url: 'http://127.0.0.1:11434/api/tags' },
    respondWith: () => { intercepted = true; },
  });
  assert.equal(intercepted, false);
});

test('service worker leaves the local model cache intact on upgrade', async () => {
  const handlers = {};
  const deleted = [];
  const sw = readFileSync(join(__dirname, '..', '..', 'sw.js'), 'utf8');
  vm.runInNewContext(sw, {
    self: { addEventListener: (type, handler) => { handlers[type] = handler; }, clients: { claim: async () => {} } },
    caches: {
      keys: async () => ['biblia-app-v100', 'biblia-app-v137', 'transformers-cache'],
      delete: async (name) => { deleted.push(name); },
    },
  });
  let pending;
  handlers.activate({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(deleted, ['biblia-app-v100']);
});
