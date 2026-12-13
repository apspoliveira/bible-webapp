'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { findReferences } = require('./build_study_book.js');
const bookPaths = require('../src/js/study-book-paths.js');

const id = 'magazine-bri-artigos';
const title = 'BRI — Artigos';

function renderBody(body) {
  const lines = [];
  let buffer = '';

  function flush() {
    if (buffer.trim()) lines.push(...buffer.split(/\r?\n/));
    buffer = '';
  }

  function visit(node) {
    if (!node || typeof node !== 'object' || typeof node.type !== 'string') {
      throw new Error('Nó de texto inválido.');
    }
    if (node.content !== undefined && !Array.isArray(node.content)) {
      throw new Error('Conteúdo de nó inválido: ' + node.type);
    }
    const children = node.content || [];
    switch (node.type) {
      case 'text':
        if (typeof node.text !== 'string') throw new Error('Nó de texto sem texto.');
        buffer += node.text;
        break;
      case 'hardBreak':
        buffer += '\n';
        break;
      case 'footnoteReference':
        buffer += '[';
        children.forEach(visit);
        buffer += ']';
        break;
      case 'image': {
        flush();
        const attrs = node.attrs || {};
        const description = [attrs.alt, attrs.caption].filter((value) => typeof value === 'string' && value.trim()).join(' — ');
        lines.push('[Imagem não incluída' + (description ? ': ' + description : '') + ']');
        break;
      }
      case 'paragraph':
      case 'heading':
        children.forEach(visit);
        flush();
        break;
      case 'footnote': {
        flush();
        const noteId = node.attrs && node.attrs.id;
        if (typeof noteId === 'string' && noteId.startsWith('fn:')) buffer = '[' + noteId.slice(3) + '] ';
        children.forEach(visit);
        flush();
        break;
      }
      case 'listItem':
        flush();
        buffer = '- ';
        children.forEach(visit);
        flush();
        break;
      case 'tableRow':
        flush();
        children.forEach((cell, index) => {
          if (cell.type !== 'tableCell') throw new Error('Célula de tabela inválida.');
          if (index) buffer += ' | ';
          if (!Array.isArray(cell.content)) throw new Error('Conteúdo de célula inválido.');
          buffer += renderBody({ type: 'doc', content: cell.content }).join(' / ');
        });
        flush();
        break;
      case 'doc':
      case 'footnotes':
      case 'bulletList':
      case 'orderedList':
      case 'blockquote':
      case 'table':
        children.forEach(visit);
        break;
      default:
        throw new Error('Tipo de nó não suportado: ' + node.type);
    }
  }

  if (!body || body.type !== 'doc') throw new Error('Documento do artigo inválido.');
  visit(body);
  flush();
  return lines;
}

function buildCollection(input) {
  if (!input || !Array.isArray(input.articles) || !input.articles.length) {
    throw new Error('O ficheiro não contém artigos.');
  }
  const lines = [], sections = [];
  const seen = new Set();
  for (const article of input.articles) {
    if (!article || typeof article.title !== 'string' || !article.title.trim() ||
        typeof article.url !== 'string' || article.status !== 200 || !Array.isArray(article.authors) ||
        !Array.isArray(article.files)) throw new Error('Metadados de artigo inválidos.');
    const url = new URL(article.url);
    if (url.protocol !== 'https:' || url.hostname !== 'adventistbiblicalresearch.org' ||
        url.username || url.password) throw new Error('Fonte de artigo inválida: ' + article.url);
    if (seen.has(article.url)) throw new Error('Artigo duplicado: ' + article.url);
    seen.add(article.url);
    const body = renderBody(article.body);
    if (!body.some((line) => line.trim() && !line.startsWith('[Imagem não incluída'))) {
      throw new Error('Artigo sem texto: ' + article.title);
    }
    sections.push({ title: article.title, start: lines.length });
    lines.push(article.title);
    const authors = article.authors.map((author) => {
      if (!author || typeof author.name !== 'string' || !author.name.trim()) throw new Error('Autor inválido: ' + article.title);
      return author.name;
    });
    if (authors.length) lines.push('Autor(es): ' + authors.join(', '));
    if (typeof article.publishedAt === 'string' && article.publishedAt) lines.push('Data: ' + article.publishedAt);
    lines.push('Fonte: ' + article.url);
    if (article.abstract !== null && article.abstract !== undefined) {
      if (typeof article.abstract !== 'string') throw new Error('Resumo inválido: ' + article.title);
      if (article.abstract.trim()) lines.push('Resumo: ' + article.abstract);
    }
    if (article.files.length) lines.push('Anexos indicados na fonte: ' + article.files.length + ' (não incluídos).');
    lines.push(...body);
  }
  const index = {};
  lines.forEach((line, lineNumber) => {
    const refs = new Set(['por', 'spa', 'eng'].flatMap((language) => findReferences(line, language)));
    for (const ref of refs) {
      if (!index[ref]) index[ref] = [];
      index[ref].push(lineNumber);
    }
  });
  return { version: 1, id, title, language: 'por', lines, sections, references: index,
    bri: { collectedAt: input.collectedAt, sources: input.articles, pdfs: input.pdfs } };
}

function main(filename) {
  if (!filename) throw new Error('Indique o ficheiro JSON de artigos BRI.');
  const input = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const data = buildCollection(input);
  const root = path.resolve(__dirname, '..');
  const output = path.join(root, ...bookPaths.path(id).split('/').map(decodeURIComponent));
  const manifestPath = path.join(root, 'data', 'study-books', 'magazines.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.version !== 1 || !Array.isArray(manifest.issues)) throw new Error('Catálogo de revistas inválido.');
  if (manifest.issues.some((item) => item.id === id) || fs.existsSync(output)) {
    throw new Error('A coleção BRI já existe; não será substituída.');
  }
  manifest.issues.push({ id, title, magazine: 'Biblical Research Institute', language: 'por',
    articles: input.articles.length, source: 'https://adventistbiblicalresearch.org/pt/articles' });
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
  console.log(input.articles.length + ' artigos BRI importados em ' + output);
}

if (require.main === module) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error('Importação BRI falhou:', error.message);
    process.exitCode = 1;
  }
}

module.exports = { renderBody, buildCollection };
