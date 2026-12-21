const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const storage = new Map();
const sandbox = {
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
  window: {},
  Date,
  Math,
};

vm.runInNewContext(
  fs.readFileSync('src/js/message-ideas-store.js', 'utf8'),
  sandbox,
);

const store = sandbox.window.MessageIdeasStore;
const source = { collection: 'literature', id: 'book-1', title: 'Livro', line: 12 };
const idea = store.addSource({ reference: 'João 3:16', source, summary: 'Uma síntese.' });
assert.equal(store.list().length, 1);
assert.equal(idea.summary, 'Uma síntese.');

const updated = store.update(idea.id, { title: 'A mensagem', notes: 'A minha reflexão.' });
assert.equal(updated.title, 'A mensagem');
assert.equal(store.list()[0].notes, 'A minha reflexão.');

const backup = store.exportBackup();
store.remove(idea.id);
assert.equal(store.list().length, 0);
assert.equal(store.importBackup(backup).length, 1);
assert.throws(() => store.importBackup('{"bad":true}'), /cópia válida/);
