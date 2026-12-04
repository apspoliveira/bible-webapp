const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createApi, publicUrl } = require('../src/js/gemini-notebook.js');

const notebook = 'notebooks/550e8400-e29b-41d4-a716-446655440000';

test('paginates notebooks and sources and sends the token without caching', async () => {
  const calls = [];
  const api = createApi(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ nextPageToken: 'next' }) };
  }, () => 'test-token');
  await api.listNotebooks('a+b');
  await api.listSources(notebook, 'next');
  assert.match(calls[0].url, /notebooks\?pageSize=100&pageToken=a%2Bb$/);
  assert.match(calls[1].url, /sources\?pageSize=100&pageToken=next$/);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer test-token');
  assert.equal(calls[0].options.cache, 'no-store');
});

test('creates and renames notebooks and adds a public link', async () => {
  const calls = [];
  const api = createApi(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({}) };
  }, () => 'token');
  await api.createNotebook('Estudo');
  await api.renameNotebook(notebook, 'Novo nome');
  await api.addSource(notebook, 'https://example.org/article', 'Artigo');
  assert.deepEqual(JSON.parse(calls[0].options.body), { displayName: 'Estudo' });
  assert.equal(calls[1].options.method, 'PATCH');
  assert.match(calls[1].url, /updateMask=displayName$/);
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    displayName: 'Artigo', webContent: { url: 'https://example.org/article' }
  });
});

test('rejects invalid URLs, notebook paths and unauthenticated requests', async () => {
  assert.throws(() => publicUrl('http://example.org'), /HTTPS/);
  assert.throws(() => publicUrl('https://user:pass@example.org/'), /credenciais/);
  assert.throws(() => publicUrl('not-a-url'), /HTTPS/);
  let called = false;
  const api = createApi(async () => { called = true; }, () => '');
  await assert.rejects(api.listNotebooks(), /Ligue primeiro/);
  assert.throws(() => api.listSources('notebooks/../../other'), /inválido/);
  assert.equal(called, false);
});

test('surfaces API errors to the user', async () => {
  const api = createApi(async () => ({
    ok: false, status: 403, json: async () => ({ error: { message: 'Acesso recusado' } })
  }), () => 'token');
  await assert.rejects(api.listNotebooks(), /Acesso recusado/);
});

test('service worker bypasses authenticated Google requests', () => {
  const handlers = {};
  const self = {
    location: { origin: 'http://localhost:8791' },
    addEventListener: (type, handler) => { handlers[type] = handler; }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), { self, URL });
  let intercepted = false;
  handlers.fetch({
    request: { method: 'GET', url: 'https://notebook.googleapis.com/v1/notebooks' },
    respondWith: () => { intercepted = true; }
  });
  assert.equal(intercepted, false);
});
