'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'local-translation.js'), 'utf8');

// Loads the script with a fake browser: storage, the local server (503: no translator
// installed), the online service, and the browser's own translator.
function load({ stored = {}, translator, online }) {
  const store = Object.assign({}, stored);
  const root = {
    localStorage: {
      getItem: (key) => (key in store ? store[key] : null),
      setItem: (key, value) => { store[key] = String(value); },
      removeItem: (key) => { delete store[key]; }
    },
    navigator: { onLine: true },
    Translator: translator,
    fetch: async (url) => {
      if (String(url) === 'translate') {
        return { ok: false, status: 503, headers: { get: () => 'application/json' }, text: async () => '{"error":"no"}' };
      }
      const q = decodeURIComponent(String(url).split('q=')[1].split('&')[0]);
      const body = JSON.stringify({ responseStatus: 200, responseData: { translatedText: online(q) } });
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, text: async () => body };
    }
  };
  root.window = root;
  vm.runInNewContext(source, Object.assign(root, { localStorage: root.localStorage, navigator: root.navigator,
    fetch: root.fetch, document: {}, console }));
  return { translation: root.LocalTranslation, store };
}

const brokenTranslator = {
  availability: async () => 'available',
  create: async () => ({ translate: async () => 'Crucificado e Ressuscitado' })
};

test('a broken on-device translator that answers the same to everything is not trusted', async () => {
  const { translation } = load({ translator: brokenTranslator, online: (q) => 'PT:' + q });
  const first = await translation.translateText('Compare also the dead in Christ shall rise first');
  const second = await translation.translateText('Peter stood up with the eleven and raised his voice');
  const third = await translation.translateText('Short words');
  assert.strictEqual(second, 'PT:Peter stood up with the eleven and raised his voice');
  assert.strictEqual(third, 'PT:Short words');
  assert.notStrictEqual(first, second);
});

test('cached translations that are one phrase for many texts are dropped', async () => {
  const bad = {};
  ['one two three four five six', 'seven eight nine ten eleven', 'twelve thirteen fourteen fifteen'].forEach((k) => {
    bad[k] = { t: 'Crucificado e Ressuscitado', at: 1 };
  });
  bad['Good text here, long enough to count'] = { t: 'Texto bom aqui, longo o bastante', at: 2 };
  const { translation, store } = load({ stored: { 'bibleTranslationCache.v1': JSON.stringify(bad) },
    translator: undefined, online: (q) => 'PT:' + q });
  assert.strictEqual(await translation.translateText('seven eight nine ten eleven'), 'PT:seven eight nine ten eleven');
  assert.strictEqual(await translation.translateText('Good text here, long enough to count'), 'Texto bom aqui, longo o bastante');
  const kept = JSON.parse(store['bibleTranslationCache.v1']);
  assert.ok(!('one two three four five six' in kept));
});

test('an implausible translation is not shown nor cached: the original stays', async () => {
  const { translation, store } = load({ translator: undefined, online: () => 'x' });
  const text = 'A sentence that is certainly much longer than one letter';
  assert.strictEqual(await translation.translateText(text), text);
  const kept = JSON.parse(store['bibleTranslationCache.v1'] || '{}');
  assert.ok(!(text in kept));
});

test('a short title answered with a whole paragraph keeps its original', async () => {
  const paragraph = '1. Jó respondeu. Jó tem vindo a subir constantemente a longa escada do desespero para a fé.';
  const { translation } = load({ translator: undefined, online: () => paragraph });
  assert.strictEqual(await translation.translateText('21. God On Trial'), '21. God On Trial');
});

test('the same long answer to different texts is only believed for the first', async () => {
  const paragraph = '1. Jó respondeu. Jó tem vindo a subir constantemente a longa escada do desespero para a fé.';
  const { translation } = load({ translator: undefined, online: () => paragraph });
  const a = 'Job answered the Lord. Job has been climbing the long ladder from despair to faith.';
  const b = 'And the Lord blessed the latter end of Job more than his beginning, and he had fourteen thousand sheep.';
  assert.strictEqual(await translation.translateText(a), paragraph);
  assert.strictEqual(await translation.translateText(b), b);
});
