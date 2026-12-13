'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..', '..');
const paths = require(path.join(root, 'src', 'js', 'study-book-paths.js'));
const referenceOptions = require(path.join(root, 'src', 'js', 'study-reference-options.js'));

function buildIndex(catalogue, bible, loadBook) {
  if (!Array.isArray(catalogue) || !Array.isArray(bible)) throw new Error('Catálogo ou Bíblia inválidos.');
  const books = [];
  const references = Object.create(null);
  const seen = new Set();
  for (const item of catalogue.filter((entry) => entry.collection === 'prophecy')
    .sort((a, b) => a.title.localeCompare(b.title, 'pt'))) {
    if (!item.id || typeof item.id !== 'string' || typeof item.title !== 'string' || seen.has(item.id)) {
      throw new Error('Entrada duplicada ou inválida no catálogo do Espírito de Profecia.');
    }
    seen.add(item.id);
    const data = loadBook(item);
    if (!data || data.version !== 1 || data.id !== item.id || !Array.isArray(data.lines) ||
        !data.lines.every((line) => typeof line === 'string') || !data.references ||
        typeof data.references !== 'object' || Array.isArray(data.references)) {
      throw new Error('Dados inválidos para ' + item.id + '.');
    }
    try {
      referenceOptions.build(data.references, bible, data.lines.length);
    } catch (error) {
      throw new Error('Índice inválido para ' + item.id + ': ' + error.message);
    }
    const index = books.length;
    books.push({ id: item.id, title: item.title });
    for (const [key, lines] of Object.entries(data.references)) {
      if (!lines.length) continue;
      if (!references[key]) references[key] = [];
      for (const line of lines) references[key].push([index, line]);
    }
  }
  return { version: 1, books, references };
}

function readGlobal(file, name) {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  return context.window[name];
}

function main() {
  const catalogue = readGlobal(path.join(root, 'src', 'js', 'study-books.js'), 'STUDY_BOOKS');
  const bible = readGlobal(path.join(root, 'data', 'bible_pt.js'), 'BIBLE_PT');
  const result = buildIndex(catalogue, bible, (item) => {
    const file = path.join(root, ...paths.path(item.id, item).split('/').map(decodeURIComponent));
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (error) {
      throw new Error('Não foi possível ler ' + item.id + ': ' + error.message);
    }
  });
  const output = path.join(__dirname, '..', 'public', 'prophecy-reference-index.json');
  const temporary = output + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(temporary, JSON.stringify(result), { flag: 'wx' });
    fs.renameSync(temporary, output);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
  console.log('Índice de referências preparado para ' + result.books.length + ' livros.');
}

if (require.main === module) main();
module.exports = { buildIndex };
