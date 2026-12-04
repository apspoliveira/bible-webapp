'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

class Element {
  constructor() {
    this.children = [];
    this.listeners = {};
    this.value = '';
    this.textContent = '';
  }
  appendChild(child) { this.children.push(child); }
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; this.textContent = ''; }
  get childElementCount() { return this.children.length; }
  addEventListener(event, callback) { this.listeners[event] = callback; }
  trigger(event) { this.listeners[event](); }
}

function setup(initialStorage) {
  const elements = Object.fromEntries(['needTopic', 'needResults', 'needHistoryStatus', 'clearNeedHistory']
    .map(id => [id, new Element()]));
  const storage = initialStorage || {};
  const window = {
    localStorage: {
      getItem: key => storage[key] || null,
      setItem: (key, value) => { storage[key] = value; }
    },
    addEventListener: () => {}
  };
  const document = { getElementById: id => elements[id], createElement: () => new Element() };
  const context = vm.createContext({ window, document });
  for (const file of ['data/bible_pt.js', 'data/bible_kjv.js', 'data/bible_pt_ms.js', 'verse-suggestions.js']) {
    const targetPath = file.startsWith('data/')
      ? path.join(__dirname, '..', file)
      : path.join(__dirname, '..', 'src', 'js', file);
    vm.runInContext(fs.readFileSync(targetPath, 'utf8'), context, { filename: file });
  }
  let opened;
  const api = window.VerseSuggestions;
  api.init((...ref) => { opened = ref; }, window.BIBLE_PT, [0, 1, 1]);
  return { api, window, elements, storage, getOpened: () => opened };
}

function choose(app, topic) {
  app.elements.needTopic.value = topic;
  app.elements.needTopic.trigger('change');
  return app.elements.needResults.children;
}

test('all topic references exist in each translation and open the selected verse', () => {
  const app = setup();
  assert.match(choose(app, 'ansiedade')[0].children[0].textContent, /Filipenses 4:6/);
  assert.match(choose(app, 'gratidao')[0].children[0].textContent, /1 Tessalonicenses 5:18/);
  for (const dataset of [app.window.BIBLE_PT, app.window.BIBLE_KJV, app.window.BIBLE_PT_MS]) {
    app.api.render(dataset);
    for (const option of app.elements.needTopic.children) {
      const results = choose(app, option.value);
      assert.equal(results.length, 4, option.value);
      for (const result of results) assert.ok(result.children[2].textContent);
    }
  }
  const results = choose(app, 'amor');
  assert.match(results[0].children[0].textContent, /3:16/);
  results[0].children[3].trigger('click');
  assert.deepEqual(app.getOpened(), [42, 3, 16]);
});

test('recently consulted verses are prioritized, persisted and cleared', () => {
  const app = setup();
  const results = choose(app, 'ansiedade');
  assert.match(results[0].children[0].textContent, /4:6/);
  app.api.record(22, 41, 10);
  app.api.render(app.window.BIBLE_PT);
  assert.match(app.elements.needResults.children[0].children[0].textContent, /41:10/);
  assert.equal(app.elements.needResults.children[0].children[1].textContent, 'Já consultado');
  const restored = setup(app.storage);
  assert.match(choose(restored, 'ansiedade')[0].children[0].textContent, /41:10/);
  restored.elements.clearNeedHistory.trigger('click');
  assert.match(restored.elements.needResults.children[0].children[0].textContent, /4:6/);
  assert.deepEqual(JSON.parse(restored.storage['bibleVerseSuggestions.history.v1']), []);
});

test('storage errors are visible and suggestions remain usable', () => {
  const app = setup();
  app.window.localStorage.setItem = () => { throw new Error('blocked'); };
  app.api.record(22, 41, 10);
  assert.match(app.elements.needHistoryStatus.textContent, /Não foi possível guardar/);
  assert.match(choose(app, 'ansiedade')[0].children[0].textContent, /41:10/);
});
