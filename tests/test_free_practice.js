'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor() {
    this.listeners = {};
    const classes = new Set();
    this.classList = {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value),
      contains: value => classes.has(value)
    };
    this.textContent = '';
    this.value = '';
    this.innerHTML = '';
    this.disabled = false;
  }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  trigger(name, event = {}) { if (this.listeners[name]) this.listeners[name](event); }
  querySelectorAll() {
    if (!this.innerHTML.includes('<button')) return [];
    this.button = new Element();
    return [this.button];
  }
  focus() {}
  querySelector() { return null; }
  contains() { return true; }
}

function setup(entry) {
  const elements = {};
  const get = id => {
    if (!elements[id]) {
      elements[id] = new Element();
      if (id === 'clearFreePracticeBtn') elements[id].classList.add('d-none');
    }
    return elements[id];
  };
  const storage = {};
  let init;
  const document = {
    title: 'Prática', getElementById: get,
    addEventListener: (name, callback) => { if (name === 'DOMContentLoaded') init = callback; }
  };
  const dir = {
    name: 'Bíblia',
    queryPermission: async () => 'granted',
    async *entries() { yield ['ficheiro.md', { kind: 'file' }]; }
  };
  const window = {
    BIBLE_PT: [],
    BibleAutocomplete: {
      normalizeLoose: value => value.toLowerCase(), removeGhost() {},
      stripCaretAnchors: text => text, getCaretOffset: el => el.textContent.length,
      rebuildHighlightedWindow() {}, findReferenceContext: () => null,
      endOfContentOffset: text => text.length, setCaretOffset() {}
    },
    FileStorage: { hasFSA: true, wrapFsaEntry: () => entry },
    StudyPanel: { hide() {} },
    confirm: () => true,
    showDirectoryPicker: async () => dir,
    localStorage: {
      getItem: key => storage[key] ?? null,
      setItem: (key, value) => { storage[key] = value; }
    },
    addEventListener() {}
  };
  window.getSelection = () => ({ rangeCount: 1, getRangeAt: () => ({ endContainer: {} }) });
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/fileapp.js'), 'utf8'), {
    window, document, location: { protocol: 'http:' }, console, setTimeout, clearTimeout
  });
  init();
  return { elements, window, storage };
}

async function settle() {
  for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve));
}

test('free practice is saved immediately and restored without opening a file', async () => {
  const app = setup();
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  const text = 'João 3:16 Porque\nRomanos 8:28 E';
  app.elements.fileEditor.textContent = text;
  app.elements.fileEditor.trigger('input');
  assert.equal(app.storage['bibleFreePractice.v1'], text);
  assert.match(app.elements.saveStatus.textContent, /Guardado neste navegador/);

  const next = setup();
  next.storage['bibleFreePractice.v1'] = text;
  next.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(next.elements.fileEditor.textContent, text);
});

test('the completion button and suggestion tap both save accepted text', async () => {
  const app = setup();
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  app.window.BibleAutocomplete.acceptGhost = editor => {
    editor.textContent += 'palavra ';
    return true;
  };
  app.elements.fileCompleteBtn.trigger('click');
  assert.equal(app.storage['bibleFreePractice.v1'], 'palavra ');

  app.elements.fileEditor.trigger('click', {
    target: { classList: { contains: name => name === 'ac-ghost' } }
  });
  assert.equal(app.storage['bibleFreePractice.v1'], 'palavra palavra ');
});

test('CRLF drafts are loaded with LF only (lone CRs became blank lines in the windowed rebuild)', async () => {
  const app = setup();
  app.storage['bibleFreePractice.v1'] = 'João 3:16 Porque\r\nRomanos 8:28 E\r\n\nSalmos 1:1';
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16 Porque\nRomanos 8:28 E\n\nSalmos 1:1');
  // Any edit writes the normalized text back without adding or removing lines.
  app.elements.fileEditor.trigger('input');
  assert.equal(app.storage['bibleFreePractice.v1'], 'João 3:16 Porque\nRomanos 8:28 E\n\nSalmos 1:1');
});

test('switching from a file waits for its save and preserves the free draft', async () => {
  let release;
  let saved = 'original';
  const entry = {
    path: 'ficheiro.md',
    read: async () => saved,
    write: text => new Promise(resolve => { release = () => { saved = text; resolve(); }; })
  };
  const app = setup(entry);
  app.storage['bibleFreePractice.v1'] = 'rascunho';
  app.elements.openFolderBtn.trigger('click');
  await settle();
  app.elements.fileList.button.trigger('click');
  await settle();
  app.elements.fileEditor.textContent = 'edição pendente';
  app.elements.fileEditor.trigger('input');
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(app.elements.fileEditor.contentEditable, 'false');
  assert.equal(app.elements.fileEditor.textContent, 'edição pendente');
  release();
  await settle();
  assert.equal(saved, 'edição pendente');
  assert.equal(app.elements.fileEditor.textContent, 'rascunho');
  assert.equal(app.storage['bibleFreePractice.v1'], 'rascunho');
});

test('a failed save prevents switching and leaves the edited file intact', async () => {
  const entry = {
    path: 'ficheiro.md', read: async () => 'original',
    write: async () => { throw new Error('sem permissão'); }
  };
  const app = setup(entry);
  app.elements.openFolderBtn.trigger('click');
  await settle();
  app.elements.fileList.button.trigger('click');
  await settle();
  app.elements.fileEditor.textContent = 'alteração';
  app.elements.fileEditor.trigger('input');
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(app.elements.fileEditor.textContent, 'alteração');
  assert.equal(app.elements.fileEditor.contentEditable, 'true');
  assert.match(app.elements.saveStatus.textContent, /sem permissão/);
});

test('switching waits for an in-flight save and then saves newer edits', async () => {
  const writes = [];
  let saved = 'original';
  const entry = {
    path: 'ficheiro.md',
    read: async () => saved,
    write: text => new Promise(resolve => {
      writes.push({ text, finish: () => { saved = text; resolve(); } });
    })
  };
  const app = setup(entry);
  app.elements.openFolderBtn.trigger('click');
  await settle();
  app.elements.fileList.button.trigger('click');
  await settle();
  app.elements.fileEditor.textContent = 'primeira edição';
  app.elements.fileEditor.trigger('input');
  await new Promise(resolve => setTimeout(resolve, 650));
  assert.equal(writes.length, 1);
  app.elements.fileEditor.textContent = 'edição mais recente';
  app.elements.fileEditor.trigger('input');
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  writes[0].finish();
  await settle();
  assert.equal(writes.length, 2);
  assert.equal(writes[1].text, 'edição mais recente');
  writes[1].finish();
  await settle();
  assert.equal(saved, 'edição mais recente');
  assert.equal(app.elements.currentFilePath.textContent, 'Prática livre (neste navegador)');
});

test('storage failures are reported without clearing the free practice', async () => {
  const app = setup();
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  app.window.localStorage.setItem = () => { throw new Error('armazenamento indisponível'); };
  app.elements.fileEditor.textContent = 'João 3:16';
  app.elements.fileEditor.trigger('input');
  assert.match(app.elements.saveStatus.textContent, /armazenamento indisponível/);
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16');
});

test('clearing requires confirmation and only removes the free draft', async () => {
  const entry = { path: 'ficheiro.md', read: async () => 'ficheiro', write: async () => {} };
  const app = setup(entry);
  app.storage['bibleFreePractice.v1'] = 'João 3:16';
  app.storage.other = 'preservado';
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(app.elements.clearFreePracticeBtn.classList.contains('d-none'), false);
  app.window.confirm = () => false;
  app.elements.clearFreePracticeBtn.trigger('click');
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16');
  assert.equal(app.storage['bibleFreePractice.v1'], 'João 3:16');
  app.window.confirm = () => true;
  app.elements.clearFreePracticeBtn.trigger('click');
  assert.equal(app.elements.fileEditor.textContent, '');
  assert.equal(app.storage['bibleFreePractice.v1'], '');
  assert.equal(app.storage.other, 'preservado');
  const next = setup();
  next.storage['bibleFreePractice.v1'] = app.storage['bibleFreePractice.v1'];
  next.elements.openFreePracticeBtn.trigger('click');
  await settle();
  assert.equal(next.elements.fileEditor.textContent, '');

  app.elements.openFolderBtn.trigger('click');
  await settle();
  app.elements.fileList.button.trigger('click');
  await settle();
  assert.equal(app.elements.clearFreePracticeBtn.classList.contains('d-none'), true);
  app.elements.clearFreePracticeBtn.trigger('click');
  assert.equal(app.elements.fileEditor.textContent, 'ficheiro');
});

test('failed clearing preserves the draft and reports the error', async () => {
  const app = setup();
  app.storage['bibleFreePractice.v1'] = 'João 3:16';
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  app.window.localStorage.setItem = () => { throw new Error('sem acesso'); };
  app.elements.clearFreePracticeBtn.trigger('click');
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16');
  assert.equal(app.storage['bibleFreePractice.v1'], 'João 3:16');
  assert.match(app.elements.saveStatus.textContent, /sem acesso/);
});

function setupWithDom() {
  const elements = {};
  const get = id => {
    if (!elements[id]) {
      elements[id] = new Element();
      elements[id].children = [];
      elements[id].appendChild = child => { elements[id].children.push(child); };
      elements[id].replaceChildren = (...nodes) => { elements[id].children = nodes; };
    }
    return elements[id];
  };
  const storage = {};
  let init;
  const document = {
    title: 'Prática',
    head: { appendChild() {} },
    getElementById: get,
    createElement: () => {
      const el = new Element();
      el.children = [];
      el.appendChild = child => { el.children.push(child); };
      return el;
    },
    addEventListener: (name, callback) => { if (name === 'DOMContentLoaded') init = callback; }
  };
  const window = {
    BIBLE_PT: [],
    BibleAutocomplete: {
      normalizeLoose: value => value.toLowerCase(), removeGhost() {},
      stripCaretAnchors: text => text, getCaretOffset: el => el.textContent.length,
      rebuildHighlightedWindow() {}, findReferenceContext: () => null,
      endOfContentOffset: text => text.length, setCaretOffset() {}
    },
    FileStorage: { hasFSA: false },
    StudyPanel: { hide() {} },
    confirm: () => true,
    prompt: (_msg, def) => def + ' editada',
    localStorage: {
      getItem: key => storage[key] ?? null,
      setItem: (key, value) => { storage[key] = value; },
      removeItem: key => { delete storage[key]; }
    },
    addEventListener() {}
  };
  window.getSelection = () => ({ rangeCount: 1, getRangeAt: () => ({ endContainer: {} }) });
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/js/fileapp.js'), 'utf8'), {
    window, document, location: { protocol: 'http:' }, console, setTimeout, clearTimeout
  });
  init();
  return { elements, window, storage };
}

test('supports creating, switching, renaming, and deleting multiple free practice tabs', async () => {
  const app = setupWithDom();
  app.elements.openFreePracticeBtn.trigger('click');
  await settle();
  app.elements.fileEditor.textContent = 'João 3:16 Porque Deus';
  app.elements.fileEditor.trigger('input');

  app.elements.newFreePracticeTabBtn.trigger('click');
  await settle();
  assert.equal(app.elements.freePracticeTabsList.children.length, 2);
  assert.equal(app.elements.fileEditor.textContent, '');
  assert.match(app.elements.currentFilePath.textContent, /Aba 2/);

  app.elements.fileEditor.textContent = 'Salmos 23:1 O Senhor';
  app.elements.fileEditor.trigger('input');

  app.elements.renameFreePracticeTabBtn.trigger('click');
  assert.match(app.elements.currentFilePath.textContent, /Aba 2 editada/);

  app.elements.freePracticeTabsList.children[0].trigger('click');
  await settle();
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16 Porque Deus');

  app.elements.freePracticeTabsList.children[1].trigger('click');
  await settle();
  assert.equal(app.elements.fileEditor.textContent, 'Salmos 23:1 O Senhor');
  app.elements.deleteFreePracticeTabBtn.trigger('click');
  await settle();
  assert.equal(app.elements.freePracticeTabsList.children.length, 1);
  assert.equal(app.elements.fileEditor.textContent, 'João 3:16 Porque Deus');
});
