'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { findReferences } = require('./build_study_book.js');
const bookPaths = require('../src/js/study-book-paths.js');

const id = 'magazine-grisda-artigos';
const title = 'GRI — Artigos';
const missing = 'Não foi possível obter o conteúdo integral deste artigo.';

function parseArticle(filename, input) {
  const text = input.replace(/\r\n?/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) throw new Error('Cabeçalho inválido: ' + filename);
  const metadata = {};
  for (const line of match[1].split('\n')) {
    const field = /^(titulo|autor|data|fonte|tipo_na_listagem): (".*")$/.exec(line);
    if (!field || Object.hasOwn(metadata, field[1])) throw new Error('Metadados inválidos: ' + filename);
    metadata[field[1]] = JSON.parse(field[2]);
    if (typeof metadata[field[1]] !== 'string') throw new Error('Metadados inválidos: ' + filename);
  }
  if (!metadata.titulo || !metadata.fonte || !Object.hasOwn(metadata, 'autor') ||
      !Object.hasOwn(metadata, 'data') || !Object.hasOwn(metadata, 'tipo_na_listagem')) {
    throw new Error('Metadados incompletos: ' + filename);
  }
  const url = new URL(metadata.fonte);
  if (url.protocol !== 'https:' || url.hostname !== 'www.grisda.org') {
    throw new Error('Fonte inválida: ' + filename);
  }
  if (!match[2].trim()) throw new Error('Artigo vazio: ' + filename);
  return { filename, metadata, body: match[2], incomplete: match[2].includes(missing) };
}

function buildCollection(articles) {
  if (!articles.length) throw new Error('Não foram encontrados artigos.');
  const lines = [], sections = [], references = {}, sources = [];
  const filenames = new Set();
  for (const article of articles) {
    if (filenames.has(article.filename)) throw new Error('Ficheiro duplicado: ' + article.filename);
    filenames.add(article.filename);
    sections.push({
      title: article.filename.replace(/-.*$/, '') + ' — ' + article.metadata.titulo +
        (article.incomplete ? ' [apenas resumo]' : ''),
      start: lines.length,
    });
    sources.push({
      file: article.filename, title: article.metadata.titulo, author: article.metadata.autor,
      date: article.metadata.data, url: article.metadata.fonte,
      listingType: article.metadata.tipo_na_listagem, incomplete: article.incomplete,
    });
    for (const line of article.body.split('\n')) {
      const index = lines.length;
      lines.push(line);
      for (const ref of findReferences(line, 'eng')) {
        if (!references[ref]) references[ref] = [];
        references[ref].push(index);
      }
    }
  }
  return { version: 1, id, title, language: 'eng', lines, sections, references, gri: { sources } };
}

function main(directory) {
  if (!directory) throw new Error('Indique a pasta dos artigos Markdown.');
  const names = fs.readdirSync(directory).filter((name) => name.toLowerCase().endsWith('.md')).sort();
  const articles = names.map((name) => parseArticle(name, fs.readFileSync(path.join(directory, name), 'utf8')));
  const data = buildCollection(articles);
  const root = path.resolve(__dirname, '..');
  const output = path.join(root, ...bookPaths.path(id).split('/').map(decodeURIComponent));
  const manifestPath = path.join(root, 'data', 'study-books', 'magazines.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.version !== 1 || !Array.isArray(manifest.issues)) throw new Error('Catálogo de revistas inválido.');
  if (manifest.issues.some((item) => item.id === id) || fs.existsSync(output)) {
    throw new Error('A coleção GRI já existe; não será substituída.');
  }
  manifest.issues.push({ id, title, magazine: 'Geoscience Research Institute', language: 'eng',
    articles: articles.length, source: 'https://www.grisda.org/articles' });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(data), { encoding: 'utf8', flag: 'wx' });
  const temporary = manifestPath + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(temporary, JSON.stringify(manifest, null, 1) + '\n', { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(temporary, manifestPath);
  } catch (error) {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    fs.unlinkSync(output);
    throw error;
  }
  console.log(articles.length + ' artigos importados; ' +
    articles.filter((article) => article.incomplete).length + ' com apenas resumo.');
}

if (require.main === module) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error('Importação GRI falhou:', error.message);
    process.exitCode = 1;
  }
}

module.exports = { parseArticle, buildCollection };
