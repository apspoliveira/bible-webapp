'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('precache uses the current source paths', function () {
  const context = { self: { addEventListener: function () {} } };
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), context);
  const root = path.join(__dirname, '..');
  for (const asset of context.ASSETS) {
    if (asset === './' || /^https:/.test(asset)) continue;
    assert.ok(fs.existsSync(path.join(root, asset)), 'Missing cached asset: ' + asset);
  }
  assert.ok(context.ASSETS.includes('src/js/study-library.js'));
  assert.ok(context.ASSETS.includes('src/js/app-shell.js'));
});

function fetchHandler() {
  const handlers = {};
  const context = {
    URL,
    self: {
      location: { origin: 'http://localhost:8791' },
      addEventListener: function (name, handler) { handlers[name] = handler; }
    },
    caches: {
      match: function () { return Promise.resolve('cached'); }
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../sw.js'), 'utf8'), context);
  return handlers.fetch;
}

test('dynamic collection catalogues bypass stale service worker cache', function () {
  const handle = fetchHandler();
  for (const path of ['/resource-books', '/magazines', '/dissertations', '/youtube', '/poetry']) {
    let response;
    handle({
      request: { method: 'GET', url: 'http://localhost:8791' + path },
      respondWith: function (value) { response = value; }
    });
    assert.equal(response, undefined, path + ' should use the network');
  }
});

test('practice context requests bypass cache regardless of source or verse', function () {
  const handle = fetchHandler();
  for (const query of [
    '?collection=prophecy&id=book-1&ref=42.1.1',
    '?collection=prophecy&id=book-1&ref=65.7.2',
    '?collection=prophecy&id=book-2&ref=65.7.2',
  ]) {
    let response;
    handle({
      request: { method: 'GET', url: 'http://localhost:8791/practice-context' + query },
      respondWith: function (value) { response = value; }
    });
    assert.equal(response, undefined, query + ' should use the network');
  }
});

test('ordinary static resources still use the cache', async function () {
  const handle = fetchHandler();
  let response;
  handle({
    request: { method: 'GET', url: 'http://localhost:8791/icons/icon-192.png' },
    respondWith: function (value) { response = value; }
  });
  assert.equal(await response, 'cached');
});

test('YouTube loading removes an old cached catalogue before fetching', async function () {
  const source = fs.readFileSync(require.resolve('../src/js/study-library.js'), 'utf8');
  const start = source.indexOf('  var catalogEndpoint = ');
  const end = source.indexOf('  }).then(function (response) {', start);
  assert.ok(start !== -1 && end !== -1);
  let stale = true;
  const opened = [];
  const caches = {
    keys: async function () { return ['biblia-app-v111', 'unrelated']; },
    open: async function (name) {
      opened.push(name);
      return {
        delete: async function (url, options) {
          assert.equal(url, 'youtube');
          assert.equal(options.ignoreSearch, true);
          stale = false;
        }
      };
    }
  };
  const result = await vm.runInNewContext(source.slice(start, end) + '  });', {
    sabbath: false, magazine: false, dissertation: false, literature: false, youtube: true, poetry: false,
    window: { caches }, caches, Promise,
    fetch: function (url, options) {
      assert.equal(url, 'youtube');
      assert.equal(options.cache, 'no-store');
      return stale ? 'stale' : 'fresh';
    }
  });
  assert.equal(result, 'fresh');
  assert.deepEqual(opened, ['biblia-app-v111']);
});
