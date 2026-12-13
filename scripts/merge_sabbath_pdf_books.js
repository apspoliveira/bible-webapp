'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { findReferences } = require('./build_study_book.js');
const bookPaths = require('../src/js/study-book-paths.js');

function sortKey(quarter) {
  const m = /^(\d{2})([abcd])$/.exec(quarter || '');
  if (!m) return 0;
  const yy = Number(m[1]);
  const year = yy >= 90 ? 1900 + yy : 2000 + yy;
  const q = { a: 1, b: 2, c: 3, d: 4 }[m[2]];
  return year * 10 + q;
}

function main(extractedPath) {
  if (!extractedPath) throw new Error('Indique o ficheiro JSON extraído dos PDFs.');
  const extracted = JSON.parse(fs.readFileSync(extractedPath, 'utf8'));
  const root = path.resolve(__dirname, '..');
  const manifestPath = path.join(root, 'data', 'study-books', 'sabbath.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { version: 1, books: [] };

  const byId = new Map(manifest.books.map((item) => [item.id, item]));

  for (const book of extracted) {
    const references = {};
    book.lines.forEach((line, lineNumber) => {
      for (const ref of findReferences(line, 'eng')) {
        if (!references[ref]) references[ref] = [];
        references[ref].push(lineNumber);
      }
    });
    const fullBook = { ...book, references };
    const relPath = bookPaths.path(fullBook.id).split('/').map(decodeURIComponent);
    const output = path.join(root, ...relPath);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(fullBook), 'utf8');

    byId.set(fullBook.id, {
      id: fullBook.id,
      title: fullBook.title,
      quarter: fullBook.quarter,
      language: fullBook.language,
      lessons: fullBook.sections.length,
    });
  }

  const books = Array.from(byId.values()).sort((a, b) => sortKey(b.quarter) - sortKey(a.quarter));
  const tempPath = manifestPath + '.' + process.pid + '.tmp';
  try {
    fs.writeFileSync(tempPath, JSON.stringify({ version: 1, books }, null, 1) + '\n', 'utf8');
    fs.renameSync(tempPath, manifestPath);
  } catch (err) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw err;
  }

  console.log(`Integrados ${extracted.length} trimestres PDF; total no catálogo: ${books.length}`);
}

if (require.main === module) {
  try {
    main(process.argv[2]);
  } catch (error) {
    console.error('Integração dos PDFs da Escola Sabatina falhou:', error.message);
    process.exitCode = 1;
  }
}
